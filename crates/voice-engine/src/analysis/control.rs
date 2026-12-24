//! Bounded, cancellable execution for analyses that hosts run on demand.
//!
//! The M2-M4 engines are synchronous and do not poll for cancellation, and
//! changing their search loops would put the measured evidence at risk. Execution
//! is therefore bounded from outside instead:
//!
//! * a fixed admission limit on analyses in flight in this process, so abandoned
//!   work cannot pile up (a late, abandoned run still occupies its slot until it
//!   truly finishes);
//! * a wall-clock allowance after which the caller gets an explicit timeout and
//!   no partial result (the worker is told to stop at its next phase boundary);
//! * a cancel registry keyed by the caller's request id, honoured by both the
//!   waiting caller and the worker's phase checks.
//!
//! Which result is computed never depends on timing: a run completes in full or
//! is discarded in full.
use crate::error::AppError;
use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering},
        mpsc, Arc, Mutex, OnceLock,
    },
    thread,
    time::{Duration, Instant},
};

pub const MAX_IN_FLIGHT: usize = 2;
const WORKER_STACK_BYTES: usize = 16 * 1024 * 1024;
const POLL: Duration = Duration::from_millis(10);

/// Admission control and the cancel registry for one engine instance. Hosts use
/// [`global`]; tests build private controllers so they cannot starve each other.
#[derive(Debug)]
pub struct Controller {
    limit: usize,
    in_flight: AtomicUsize,
    registry: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

/// The process-wide controller both hosts share.
pub fn global() -> &'static Arc<Controller> {
    static GLOBAL: OnceLock<Arc<Controller>> = OnceLock::new();
    GLOBAL.get_or_init(|| Controller::new(MAX_IN_FLIGHT))
}

struct Slot(Arc<Controller>);
impl Drop for Slot {
    fn drop(&mut self) {
        self.0.in_flight.fetch_sub(1, Ordering::SeqCst);
    }
}

struct Registration<'a> {
    controller: &'a Controller,
    id: &'a str,
}
impl Drop for Registration<'_> {
    fn drop(&mut self) {
        self.controller.lock().remove(self.id);
    }
}

/// Failure of the work itself, as opposed to the harness around it.
#[derive(Debug)]
pub enum WorkError {
    Cancelled,
    Refused(AppError),
}

impl Controller {
    pub fn new(limit: usize) -> Arc<Self> {
        Arc::new(Self {
            limit,
            in_flight: AtomicUsize::new(0),
            registry: Mutex::new(HashMap::new()),
        })
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, Arc<AtomicBool>>> {
        self.registry.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// Analyses currently occupying a slot, including abandoned ones still running.
    pub fn in_flight(&self) -> usize {
        self.in_flight.load(Ordering::SeqCst)
    }

    /// Whether this id is currently registered.
    pub fn is_running(&self, request_id: &str) -> bool {
        self.lock().contains_key(request_id)
    }

    /// Asks a running analysis to stop. Returns whether the id was in flight.
    pub fn cancel(&self, request_id: &str) -> bool {
        match self.lock().get(request_id) {
            Some(flag) => {
                flag.store(true, Ordering::SeqCst);
                true
            }
            None => false,
        }
    }

    fn acquire(self: &Arc<Self>) -> Result<Slot, AppError> {
        let mut current = self.in_flight.load(Ordering::SeqCst);
        loop {
            if current >= self.limit {
                return Err(AppError::analysis_busy());
            }
            match self.in_flight.compare_exchange(
                current,
                current + 1,
                Ordering::SeqCst,
                Ordering::SeqCst,
            ) {
                Ok(_) => return Ok(Slot(Arc::clone(self))),
                Err(actual) => current = actual,
            }
        }
    }

    /// Runs `work` on a dedicated thread and waits for it, bounded as described
    /// in the module documentation. `work` receives a predicate that turns true
    /// once the run has been cancelled or has outlived its allowance.
    pub fn run_bounded<T, F>(
        self: &Arc<Self>,
        request_id: &str,
        deadline: Duration,
        work: F,
    ) -> Result<T, AppError>
    where
        T: Send + 'static,
        F: FnOnce(&dyn Fn() -> bool) -> Result<T, WorkError> + Send + 'static,
    {
        let slot = self.acquire()?;
        let flag = Arc::new(AtomicBool::new(false));
        {
            let mut registry = self.lock();
            if registry.contains_key(request_id) {
                return Err(AppError::invalid_analysis_request(
                    "An analysis with this request id is already running.",
                ));
            }
            registry.insert(request_id.to_string(), Arc::clone(&flag));
        }
        let _registration = Registration {
            controller: self,
            id: request_id,
        };
        let (sender, receiver) = mpsc::channel();
        let worker_flag = Arc::clone(&flag);
        let spawned = thread::Builder::new()
            .name("musical-analysis".into())
            .stack_size(WORKER_STACK_BYTES)
            .spawn(move || {
                // The slot is released only when the work really ends, even if
                // the caller has already given up on it.
                let slot = slot;
                let stop = || worker_flag.load(Ordering::SeqCst);
                let result = work(&stop);
                // Before the answer: a caller that has it may ask again at once.
                drop(slot);
                let _ = sender.send(result);
            });
        if spawned.is_err() {
            return Err(AppError::analysis_failed());
        }

        let started = Instant::now();
        loop {
            match receiver.recv_timeout(POLL) {
                Ok(Ok(value)) => return Ok(value),
                Ok(Err(WorkError::Cancelled)) => return Err(AppError::analysis_cancelled()),
                Ok(Err(WorkError::Refused(error))) => return Err(error),
                Err(mpsc::RecvTimeoutError::Disconnected) => {
                    return Err(AppError::analysis_failed())
                }
                Err(mpsc::RecvTimeoutError::Timeout) => {
                    if flag.load(Ordering::SeqCst) {
                        return Err(AppError::analysis_cancelled());
                    }
                    if started.elapsed() >= deadline {
                        flag.store(true, Ordering::SeqCst);
                        return Err(AppError::analysis_timeout());
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::AppErrorCode;

    fn wait_until_idle(controller: &Controller) {
        let started = Instant::now();
        while controller.in_flight() > 0 && started.elapsed() < Duration::from_secs(5) {
            thread::sleep(Duration::from_millis(5));
        }
        assert_eq!(controller.in_flight(), 0, "the slot was never released");
    }

    #[test]
    fn returns_the_value_and_releases_the_slot() {
        let controller = Controller::new(2);
        let value = controller
            .run_bounded("ok", Duration::from_secs(5), |_| Ok::<_, WorkError>(7))
            .unwrap();
        assert_eq!(value, 7);
        assert_eq!(
            controller.in_flight(),
            0,
            "an answer means the slot is free"
        );
        assert!(!controller.cancel("ok"), "finished ids are unregistered");
    }

    #[test]
    fn deadline_returns_a_timeout_tells_the_worker_to_stop_and_frees_the_slot() {
        let controller = Controller::new(2);
        let (seen_stop, observed) = mpsc::channel();
        let error = controller
            .run_bounded("timeout", Duration::from_millis(40), move |stop| {
                let started = Instant::now();
                while !stop() && started.elapsed() < Duration::from_secs(5) {
                    thread::sleep(Duration::from_millis(2));
                }
                let _ = seen_stop.send(stop());
                Ok::<_, WorkError>(0)
            })
            .unwrap_err();
        assert_eq!(error.code, AppErrorCode::AnalysisTimeout);
        assert!(observed.recv_timeout(Duration::from_secs(5)).unwrap());
        wait_until_idle(&controller);
    }

    #[test]
    fn cancel_wakes_the_waiting_caller() {
        let controller = Controller::new(2);
        let other = Arc::clone(&controller);
        let canceller = thread::spawn(move || {
            let started = Instant::now();
            while !other.cancel("cancel") && started.elapsed() < Duration::from_secs(5) {
                thread::sleep(Duration::from_millis(2));
            }
        });
        let error = controller
            .run_bounded("cancel", Duration::from_secs(10), |stop| {
                while !stop() {
                    thread::sleep(Duration::from_millis(2));
                }
                Err::<(), _>(WorkError::Cancelled)
            })
            .unwrap_err();
        canceller.join().unwrap();
        assert_eq!(error.code, AppErrorCode::AnalysisCancelled);
        wait_until_idle(&controller);
    }

    #[test]
    fn a_panicking_worker_is_reported_and_frees_its_slot() {
        let controller = Controller::new(2);
        let error = controller
            .run_bounded("panic", Duration::from_secs(5), |_| {
                if true {
                    panic!("deliberate test panic");
                }
                Ok::<_, WorkError>(())
            })
            .unwrap_err();
        assert_eq!(error.code, AppErrorCode::AnalysisFailed);
        wait_until_idle(&controller);
    }

    #[test]
    fn the_admission_limit_refuses_extra_work_until_a_slot_frees() {
        let controller = Controller::new(1);
        let holder_controller = Arc::clone(&controller);
        let holder = thread::spawn(move || {
            holder_controller.run_bounded("first", Duration::from_secs(10), |stop| {
                while !stop() {
                    thread::sleep(Duration::from_millis(2));
                }
                Err::<(), _>(WorkError::Cancelled)
            })
        });
        let started = Instant::now();
        while !controller.is_running("first") && started.elapsed() < Duration::from_secs(5) {
            thread::sleep(Duration::from_millis(2));
        }
        let refused = controller
            .run_bounded("second", Duration::from_secs(1), |_| Ok::<_, WorkError>(()))
            .unwrap_err();
        assert_eq!(refused.code, AppErrorCode::AnalysisBusy);
        assert!(controller.cancel("first"));
        assert_eq!(
            holder.join().unwrap().unwrap_err().code,
            AppErrorCode::AnalysisCancelled
        );
        wait_until_idle(&controller);
        controller
            .run_bounded("third", Duration::from_secs(1), |_| Ok::<_, WorkError>(()))
            .unwrap();
    }

    #[test]
    fn a_duplicate_request_id_is_refused() {
        let controller = Controller::new(4);
        let holder_controller = Arc::clone(&controller);
        let holder = thread::spawn(move || {
            holder_controller.run_bounded("same", Duration::from_secs(10), |stop| {
                while !stop() {
                    thread::sleep(Duration::from_millis(2));
                }
                Err::<(), _>(WorkError::Cancelled)
            })
        });
        let started = Instant::now();
        while !controller.is_running("same") && started.elapsed() < Duration::from_secs(5) {
            thread::sleep(Duration::from_millis(2));
        }
        let refused = controller
            .run_bounded("same", Duration::from_secs(1), |_| Ok::<_, WorkError>(()))
            .unwrap_err();
        assert_eq!(refused.code, AppErrorCode::InvalidAnalysisRequest);
        controller.cancel("same");
        let _ = holder.join().unwrap();
        wait_until_idle(&controller);
    }
}
