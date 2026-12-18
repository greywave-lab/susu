//! Storage time-to-live settings, in ledgers (one ledger is about 5 seconds).
//!
//! Whenever an entry's remaining TTL drops below `THRESHOLD`, it is extended
//! to `EXTEND_TO`. Both contracts use the same values, so a circle's data and
//! its registry entry in the factory stay alive together.

/// About 7 days.
pub const THRESHOLD: u32 = 120_960;

/// About 30 days.
pub const EXTEND_TO: u32 = 518_400;
