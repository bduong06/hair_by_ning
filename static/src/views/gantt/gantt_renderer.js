import {
    diffColumn,
    localEndOf,
    localStartOf,
    datePlus,
    dateMinus,
    getRangeFromDate,
} from "./gantt_helpers";
import { useService } from "@web/core/utils/hooks";
import { _t } from "@web/core/l10n/translation";
import { AppointmentBookingGanttRenderer } from "@appointment/views/gantt/gantt_renderer";
import { patch } from "@web/core/utils/patch";
const { DateTime, Interval } = luxon;

patch(AppointmentBookingGanttRenderer.prototype, {
    /**
     * @override
     */
   setup() {
        super.setup();
        const { slotMinTime, slotMaxTime } = this.metaData;
        this.model.searchParams.context.default_appointment_status = 'request';
        this.model.searchParams.context.default_name = 'default_name';
        this.hideNonBusinessHours =  (slotMinTime && slotMaxTime) ? true : false;
        if(this.hideNonBusinessHours){
            this._rebuildMetaData();
        }
        this.notification = useService("notification");
        this.mailStore = useService("mail.store");
    },
    async computeDerivedParams() {
        const { scale } = this.metaData;
        const { interval } = scale;
        super.computeDerivedParams();
        if (this.hideNonBusinessHours && interval === 'hour'){
            let focusDate, groupBy;
            let context = this.props.model.searchParams.context;
            if (context.focusDate && context.groupBy) {
                ({ focusDate, groupBy } = context);
                const searchParams = {
                    focusDate: localStartOf(DateTime.fromISO(focusDate), interval, this.metaData),
                    groupBy: groupBy,
                }
                await this.model._buildMetaData(searchParams);
            } 
            const { globalStart, globalStop, startDate, stopDate } = this.metaData;
            const globalStartDate = localStartOf(globalStart, interval, this.metaData);
            const globalStopDate = localStartOf(globalStop, interval, this.metaData);

            this.columnCount = diffColumn(globalStartDate, globalStopDate, interval, this.metaData);
            const searchParams = {
                globalStart: globalStartDate,
                globalStop: globalStopDate,
                startDate: localStartOf(startDate, interval, this.model.metaData),
                stopDate: localStartOf(stopDate, interval, this.model.metaData)
            }
            this.model._buildMetaData(searchParams)
        } 
    },
    computeVisibleColumns() {
        const { scale } = this.metaData;
        if(!this.hideNonBusinessHours || scale.interval != 'hour'){
            super.computeVisibleColumns();
        } else {
            const [firstIndex, lastIndex] = this.virtualGrid.columnsIndexes;
            this.columnsGroups = [];
            this.columns = [];
            this.subColumns = [];
            this.coarseGridCols = {
                1: true,
                [this.columnCount * this.metaData.scale.cellPart + 1]: true,
            };
            const { globalStart, globalStop } = this.metaData;
            const { cellPart, interval, unit } = scale;

            const now = DateTime.local();

            const nowStart = now.startOf(interval);
            const nowEnd = now.endOf(interval);

            const groupsLeftBound = DateTime.max(
                globalStart,
                localStartOf(datePlus(globalStart, firstIndex, interval, this.metaData), unit, this.metaData)
            );
            const groupsRightBound = DateTime.min(
                localEndOf(datePlus(globalStart, lastIndex, interval, this.metaData), unit, this.metaData),
                globalStop
            );
            let currentGroup = null;
            for (let j = firstIndex; j <= lastIndex; j++) {
                const columnId = `__column__${j + 1}`;
                const col = j * cellPart + 1;
                const { start, stop } = this.getColumnFromColNumber(col);
                const column = {
                    id: columnId,
                    grid: { column: [col, col + cellPart] },
                    start,
                    stop,
                };
                const isToday = nowStart <= start && start <= nowEnd;
                const isPast = start < nowStart;
                if (isToday) {
                    column.isToday = true;
                }
                if (isPast) {
                    column.isPast = true;
                }   
                this.columns.push(column);

                for (let i = 0; i < cellPart; i++) {
                    const subColumn = this.getSubColumnFromColNumber(col + i);
                    this.subColumns.push({ ...subColumn, isToday, isPast, columnId });
                    this.coarseGridCols[col + i] = true;
                }

                const groupStart = localStartOf(start, unit, this.metaData);
                if (!currentGroup || !groupStart.equals(currentGroup.start)) {
                    const groupId = `__group__${this.columnsGroups.length + 1}`;
                    const startingBound = DateTime.max(groupsLeftBound, groupStart);
                    const endingBound = DateTime.min(groupsRightBound, localEndOf(groupStart, unit, this.metaData));
                    const [groupFirstCol, groupLastCol] = this.getGridColumnFromDates(
                        startingBound,
                        endingBound
                    );
                    currentGroup = {
                        id: groupId,
                        grid: { column: [groupFirstCol, groupLastCol] },
                        start: groupStart,
                    };
                    this.columnsGroups.push(currentGroup);
                    this.coarseGridCols[groupFirstCol] = true;
                    this.coarseGridCols[groupLastCol] = true;
                }
            }
        }
    },
    getColumnFromColNumber(col) {
        let column;
        const { scale } = this.metaData;
        if(!this.hideNonBusinessHours || scale.interval !== 'hour'){
            column = super.getColumnFromColNumber(col);
        } else {
            column = this.mappingColToColumn.get(col);
            if (!column) {
                const { globalStart } = this.metaData;
                const { interval, cellPart } = scale;
                const delta = (col - 1) % cellPart;
                const columnIndex = ((col - 1 - delta) / cellPart);
                const start = datePlus(globalStart, columnIndex, interval, this.metaData);
                const stop = start.endOf(interval);
                column = { start, stop };
                this.mappingColToColumn.set(col, column);
            }
        }
        return column;
    },
    getSubColumnFromColNumber(col) {
        let subColumn;
        const { scale } = this.metaData;
        if(!this.hideNonBusinessHours || scale.interval !== 'hour' ){
            subColumn = super.getSubColumnFromColNumber(col);
        } else {
            subColumn = this.mappingColToColumn.get(col);
            if (!subColumn) {
                const { globalStart } = this.metaData;
                const { interval, cellPart, cellTime, time } = scale;
                const delta = (col - 1) % cellPart;
                const columnIndex = ((col - 1 - delta) / cellPart);
                const start = datePlus(globalStart, columnIndex, interval, this.metaData);
                subColumn = this.makeSubColumn(start, delta, cellTime, time);
                this.mappingColToSubColumn.set(col, subColumn);
            }
        }
        return subColumn;
    },
    getGridColumnFromDates(startDate, stopDate) {
        const { scale } = this.metaData;
        if(!this.hideNonBusinessHours || scale.interval !== 'hour'){
            return super.getGridColumnFromDates(startDate, stopDate);
        } else {
            const { globalStart } = this.metaData;
            const { cellPart, interval } = scale;
            const { column: column1, delta: delta1 } = this.getSubColumnFromDate(startDate);
            const { column: column2, delta: delta2 } = this.getSubColumnFromDate(stopDate, false);
            const firstCol = 1 + diffColumn(globalStart, column1, interval, this.metaData) * cellPart + delta1;
            const span = diffColumn(column1, column2, interval, this.metaData) * cellPart + delta2 - delta1;
            return [firstCol, firstCol + span];
        }
    },
    async onPillClicked(ev, pill) {
        if (this.popover.isOpen) {
            return;
        }
        const rowId = JSON.parse(pill.rowId);
        this.actionService.currentController.props.context.booked_resource = rowId[0].resource_ids[0];
        const popoverTarget = ev.target.closest(".o_gantt_pill_wrapper");
        this.popover.open(popoverTarget, await this.getPopoverProps(pill));
    },
    getPopoverButtons(record){
        let buttons = [];
        const partner_ids = record.partner_ids || [];
        let contact_partner_id = false;
        buttons = super.getPopoverButtons(record);
        if (record.partner_ids) {
            contact_partner_id = record.partner_id
            ? partner_ids.find(partner_id => partner_id != record.partner_id[0])
            : partner_ids.length ? partner_ids[0] : false;
        }
        if(contact_partner_id){
            buttons.push({
                class: 'o_appointment_booking_message btn btn-sm btn-primary',
                onClick: () => {
                    this.onClickOpenMessage(contact_partner_id);
                },
                text: _t("Message")
            })
        }
        return buttons;
    },
    ganttCellAttClass(row, column) {
        return {
            o_sample_data_disabled: this.isDisabled(row),
            o_gantt_today: column.isToday,
            o_appointment_booking_gantt_color_grey: column.isPast,
            o_gantt_group: row.isGroup,
            o_gantt_hoverable: this.isHoverable(row),
            o_group_open: !this.model.isClosed(row.id),
            o_gantt_readonly: row.readonly,
        };
    },
    async onClickOpenMessage(partner_id) {

        const channelId = await this.orm.call(
            "calendar.event",
            "get_attendee_discuss_channel",
            [partner_id]
        );

        if (channelId) {
            const thread = await this.mailStore.Thread.insert({
                model: "discuss.channel",
                id: channelId,
            });
            thread.open();
        } else {
            this.notification.add(_t("Customer discuss channel not found"), {
                title: "Info",
                type: "info", // Options: "info", "warning", "danger", "success"
                sticky: false,   // Set to true if the user must manually close it
            });

        }
    },
    async _rebuildMetaData(){
        const metaData = this.metaData;
        const { scale } = this.metaData;
        const { interval } = scale;
        const params = {
            focusDate: localStartOf(metaData.focusDate, interval, metaData),
            startDate: localStartOf(metaData.startDate, interval, metaData),
            stopDate: localStartOf(metaData.stopDate, interval, metaData),
            globalStart: localStartOf(metaData.globalStart, interval, metaData),
            globalStop: localStartOf(metaData.globalStop, interval, metaData),
            groupBy: metaData.groupedBy,
        }
        await this.model._buildMetaData(params);
    },
    get metaData(){
        return this.model._buildMetaData();
    }
});
