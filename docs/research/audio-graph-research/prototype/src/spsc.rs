//! Bounded single-producer single-consumer ring buffer.
//!
//! `push`, `pop` and `peek` are wait-free (a bounded number of steps, no
//! locks, no allocation). Storage is allocated once in `channel()`.
//! Dropping an item is the caller's responsibility: the real-time side never
//! drops plans; it pushes retired ones back through a second ring.

use std::cell::UnsafeCell;
use std::mem::MaybeUninit;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

struct Ring<T> {
    buf: Box<[UnsafeCell<MaybeUninit<T>>]>,
    cap: usize,
    head: AtomicUsize, // next index to read (consumer-owned)
    tail: AtomicUsize, // next index to write (producer-owned)
}

unsafe impl<T: Send> Sync for Ring<T> {}
unsafe impl<T: Send> Send for Ring<T> {}

impl<T> Drop for Ring<T> {
    fn drop(&mut self) {
        let h = *self.head.get_mut();
        let t = *self.tail.get_mut();
        for i in h..t {
            unsafe { (*self.buf[i % self.cap].get()).assume_init_drop() };
        }
    }
}

pub struct Producer<T> {
    ring: Arc<Ring<T>>,
}
pub struct Consumer<T> {
    ring: Arc<Ring<T>>,
}

pub fn channel<T>(cap: usize) -> (Producer<T>, Consumer<T>) {
    assert!(cap > 0);
    let buf = (0..cap).map(|_| UnsafeCell::new(MaybeUninit::uninit())).collect::<Vec<_>>();
    let ring = Arc::new(Ring { buf: buf.into_boxed_slice(), cap, head: AtomicUsize::new(0), tail: AtomicUsize::new(0) });
    (Producer { ring: ring.clone() }, Consumer { ring })
}

impl<T> Producer<T> {
    pub fn push(&mut self, v: T) -> Result<(), T> {
        let r = &*self.ring;
        let t = r.tail.load(Ordering::Relaxed);
        let h = r.head.load(Ordering::Acquire);
        if t - h == r.cap {
            return Err(v);
        }
        unsafe { (*r.buf[t % r.cap].get()).write(v) };
        r.tail.store(t + 1, Ordering::Release);
        Ok(())
    }
    pub fn len(&self) -> usize {
        let r = &*self.ring;
        r.tail.load(Ordering::Relaxed) - r.head.load(Ordering::Acquire)
    }
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
    pub fn capacity(&self) -> usize {
        self.ring.cap
    }
}

impl<T> Consumer<T> {
    pub fn pop(&mut self) -> Option<T> {
        let r = &*self.ring;
        let h = r.head.load(Ordering::Relaxed);
        let t = r.tail.load(Ordering::Acquire);
        if h == t {
            return None;
        }
        let v = unsafe { (*r.buf[h % r.cap].get()).assume_init_read() };
        r.head.store(h + 1, Ordering::Release);
        Some(v)
    }
    pub fn peek(&self) -> Option<&T> {
        let r = &*self.ring;
        let h = r.head.load(Ordering::Relaxed);
        let t = r.tail.load(Ordering::Acquire);
        if h == t {
            return None;
        }
        Some(unsafe { (*r.buf[h % r.cap].get()).assume_init_ref() })
    }
    pub fn len(&self) -> usize {
        let r = &*self.ring;
        r.tail.load(Ordering::Acquire) - r.head.load(Ordering::Relaxed)
    }
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}
