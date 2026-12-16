/** @odoo-module **/

import { ActivityMenu } from "@mail/core/web/activity_menu";
import { patch } from "@web/core/utils/patch";
import { useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { deserializeDateTime, formatDateTime } from "@web/core/l10n/dates";

patch(ActivityMenu.prototype, {
    setup() {
        super.setup(...arguments);
        this.orm = useService("orm");
        this.salonState = useState({
            appointments: [],
            loading: false,
        });
    },

    async onBeforeOpen() {
        await super.onBeforeOpen(...arguments);
        await this.loadTodaysAppointments();
    },

    async loadTodaysAppointments() {
        this.salonState.loading = true;
        const today = luxon.DateTime.now().toISODate();
        try {
            // Adjust model name ('resource.booking') and field names to match your booking model
            this.salonState.appointments = await this.orm.searchRead(
                "calendar.event",
                [
                    ["start", ">=", `${today} 00:00:00`],
                    ["start", "<=", `${today} 23:59:59`],
                ],
                ["name", "current_attendee", "display_time", "appointment_status"],
                { order: "start asc" }
            );
        } finally {
            this.salonState.loading = false;
        }
    },

    openAppointment(bookingId) {
        this.action.doAction({
            type: "ir.actions.act_window",
            res_model: "calendar.event",
            res_id: bookingId,
            context: {
                'form_view_ref': 'hair_by_ning.calendar_event_view_form_gantt_booking_inherit_hair_by_ning'
            },
            views: [[false, "form"]],
            target: "new", // Opens in a clean modal over the calendar
        });
    },
});