//! Error codes are part of the public interface. Changing one breaks the
//! backend and webapp, so these values are locked here.

use crate::GroupError;

#[test]
fn error_codes_are_stable() {
    let expected = [
        (GroupError::InvalidConfig, 1),
        (GroupError::NotForming, 2),
        (GroupError::AlreadyMember, 3),
        (GroupError::NotMember, 4),
        (GroupError::NotEnoughMembers, 5),
        (GroupError::NotActive, 6),
        (GroupError::AlreadyContributed, 7),
        (GroupError::CycleNotReady, 8),
        (GroupError::CycleNotFound, 9),
        (GroupError::NotInvited, 10),
        (GroupError::NotInviteOnly, 11),
        (GroupError::TooManyInvites, 12),
    ];
    for (error, code) in expected {
        assert_eq!(error as u32, code, "{error:?}");
    }
}
