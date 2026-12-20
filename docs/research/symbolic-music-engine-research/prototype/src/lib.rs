//! sme-proto: research prototype of a general-purpose symbolic music engine.
//! Independent of the midi-voice-separator repository; nothing here imports it.
pub mod theory;
pub mod model;
pub mod corpus;
pub mod analysis;
pub mod engine;
pub mod views;
pub mod query;
pub mod independent;
pub mod invariants;
pub mod ops;
pub mod incremental;
pub mod api;
