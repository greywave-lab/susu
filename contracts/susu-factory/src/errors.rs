use soroban_sdk::contracterror;

/// Errors the factory contract can return.
///
/// The numeric codes are part of the public interface: the backend and the
/// webapp map them to messages, so existing codes must never change. Add new
/// errors at the end.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum FactoryError {
    /// Creating circles is paused, or `pause` was called while already paused.
    Paused = 1,
    /// `unpause` was called while not paused.
    NotPaused = 2,
    /// `accept_admin` was called with no admin transfer proposed.
    NoPendingAdmin = 3,
    /// The address isn't a circle created by this factory.
    GroupNotFound = 4,
    /// A page `limit` was zero or above `MAX_PAGE_SIZE`.
    InvalidPageSize = 5,
    /// The circle's configuration breaks a limit in `susu_types::config`.
    InvalidConfig = 6,
}
