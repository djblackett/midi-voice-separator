//! Real-time safety instrumentation.
//!
//! A counting global allocator records every allocation and deallocation made
//! while the calling thread is flagged as "inside the audio callback". This
//! detects allocation *and* destructor-driven deallocation on the real-time
//! path. It cannot detect locks or system calls; see `ctx_switches()` for a
//! coarse blocking indicator (voluntary context switches of the thread).

use std::alloc::{GlobalAlloc, Layout, System};
use std::cell::Cell;
use std::sync::atomic::{AtomicU64, Ordering};

pub struct CountingAlloc;

pub static RT_ALLOCS: AtomicU64 = AtomicU64::new(0);
pub static RT_DEALLOCS: AtomicU64 = AtomicU64::new(0);
pub static TOTAL_ALLOCS: AtomicU64 = AtomicU64::new(0);

thread_local! {
    static IN_RT: Cell<bool> = const { Cell::new(false) };
}

#[inline]
fn in_rt() -> bool {
    IN_RT.try_with(|f| f.get()).unwrap_or(false)
}

unsafe impl GlobalAlloc for CountingAlloc {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        TOTAL_ALLOCS.fetch_add(1, Ordering::Relaxed);
        if in_rt() {
            RT_ALLOCS.fetch_add(1, Ordering::Relaxed);
        }
        System.alloc(layout)
    }
    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        if in_rt() {
            RT_DEALLOCS.fetch_add(1, Ordering::Relaxed);
        }
        System.dealloc(ptr, layout)
    }
    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        TOTAL_ALLOCS.fetch_add(1, Ordering::Relaxed);
        if in_rt() {
            RT_ALLOCS.fetch_add(1, Ordering::Relaxed);
        }
        System.alloc_zeroed(layout)
    }
    unsafe fn realloc(&self, ptr: *mut u8, layout: Layout, new_size: usize) -> *mut u8 {
        TOTAL_ALLOCS.fetch_add(1, Ordering::Relaxed);
        if in_rt() {
            RT_ALLOCS.fetch_add(1, Ordering::Relaxed);
        }
        System.realloc(ptr, layout, new_size)
    }
}

/// Mark the current thread as inside / outside the real-time callback.
pub fn set_rt(on: bool) {
    let _ = IN_RT.try_with(|f| f.set(on));
}

pub fn rt_counts() -> (u64, u64) {
    (RT_ALLOCS.load(Ordering::Relaxed), RT_DEALLOCS.load(Ordering::Relaxed))
}

/// (voluntary, involuntary) context switches of the calling thread (Linux only).
pub fn ctx_switches() -> Option<(u64, u64)> {
    let s = std::fs::read_to_string("/proc/thread-self/status").ok()?;
    let mut v = None;
    let mut nv = None;
    for line in s.lines() {
        if let Some(x) = line.strip_prefix("voluntary_ctxt_switches:") {
            v = x.trim().parse().ok();
        }
        if let Some(x) = line.strip_prefix("nonvoluntary_ctxt_switches:") {
            nv = x.trim().parse().ok();
        }
    }
    Some((v?, nv?))
}
