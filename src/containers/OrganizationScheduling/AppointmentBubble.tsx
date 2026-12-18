import { EventContentArg } from '@fullcalendar/core';

import { S } from './AppointmentBubble.styles';

/** Shows the time for booked appointments and the status for the rest */
export function AppointmentBubble(eventContent: EventContentArg) {
    const status = eventContent.event.extendedProps.status;

    return (
        <S.Event>
            <S.EventName>{eventContent.event.title}</S.EventName>
            {status === 'booked' ? <div>{eventContent.timeText}</div> : <div>{status}</div>}
        </S.Event>
    );
}
