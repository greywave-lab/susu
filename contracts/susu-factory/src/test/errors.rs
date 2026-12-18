//! Error codes are part of the public interface. Changing one breaks the
//! backend and webapp, so these values are locked here.

use crate::FactoryError;

#[test]
fn error_codes_are_stable() {
    let expected = [
        (FactoryError::Paused, 1),
        (FactoryError::NotPaused, 2),
        (FactoryError::NoPendingAdmin, 3),
        (FactoryError::GroupNotFound, 4),
        (FactoryError::InvalidPageSize, 5),
        (FactoryError::InvalidConfig, 6),
    ];
    for (error, code) in expected {
        assert_eq!(error as u32, code, "{error:?}");
    }
}
