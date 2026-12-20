//! Channel messages other than notes, carried from import to export unchanged.

use midly::{num::u4, num::u7, MidiMessage, PitchBend};

use super::model::ControlEventDto;

/// Name given to exported controller tracks, followed by the source track name.
const CONTROL_TRACK_NAME: &str = "Controllers";

/// `None` for note messages, which the project models as notes.
pub(super) fn control_event(
    tick: u64,
    channel: u4,
    message: &MidiMessage,
) -> Option<ControlEventDto> {
    let (kind, first, second) = match message {
        MidiMessage::NoteOn { .. } | MidiMessage::NoteOff { .. } => return None,
        MidiMessage::Aftertouch { key, vel } => (0xa0, key.as_int(), vel.as_int()),
        MidiMessage::Controller { controller, value } => {
            (0xb0, controller.as_int(), value.as_int())
        }
        MidiMessage::ProgramChange { program } => (0xc0, program.as_int(), 0),
        MidiMessage::ChannelAftertouch { vel } => (0xd0, vel.as_int(), 0),
        MidiMessage::PitchBend { bend } => {
            let value = bend.0.as_int();
            (0xe0, (value & 0x7f) as u8, (value >> 7) as u8)
        }
    };
    Some(ControlEventDto(
        tick,
        kind | channel.as_int(),
        first,
        second,
    ))
}

/// The inverse of [`control_event`], or `None` if the stored bytes are not a
/// channel message this module produces.
pub(super) fn control_message(event: &ControlEventDto) -> Option<(u4, MidiMessage)> {
    let ControlEventDto(_, status, first, second) = *event;
    let first = u7::try_from(first)?;
    let second = u7::try_from(second)?;
    let message = match status & 0xf0 {
        0xa0 => MidiMessage::Aftertouch {
            key: first,
            vel: second,
        },
        0xb0 => MidiMessage::Controller {
            controller: first,
            value: second,
        },
        0xc0 => MidiMessage::ProgramChange { program: first },
        0xd0 => MidiMessage::ChannelAftertouch { vel: first },
        0xe0 => MidiMessage::PitchBend {
            bend: PitchBend(midly::num::u14::new(
                u16::from(first.as_int()) | (u16::from(second.as_int()) << 7),
            )),
        },
        _ => return None,
    };
    Some((u4::new(status & 0x0f), message))
}

/// The name an exported controller track gets. A name this app already wrote is
/// kept, so repeated export and import does not lengthen it.
pub(super) fn control_track_name(source_track_name: Option<String>) -> String {
    match source_track_name {
        Some(name) if name.starts_with(CONTROL_TRACK_NAME) => name,
        Some(name) => format!("{CONTROL_TRACK_NAME}: {name}"),
        None => CONTROL_TRACK_NAME.to_string(),
    }
}
