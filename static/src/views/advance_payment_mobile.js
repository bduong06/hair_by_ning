/** @odoo-module **/

import { registry } from "@web/core/registry";
import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";

// 1. Keep your working mobile modal trigger on SaleAdvancePaymentInv & AccountMove
patch(FormController.prototype, {
    async beforeExecuteActionButton(clickParams) {
        if (this.props.resModel === "sale.advance.payment.inv") {
            clickParams.context = {
                ...clickParams.context,
                is_small: Boolean(this.env.isSmall),
            };
        }

        if (
            this.props.resModel === "account.move" &&
            this.props.context?.close_after_payment &&
            (clickParams.name === "action_post" || clickParams.name === "action_register_payment")
        ) {
            clickParams.context = {
                ...clickParams.context,
                close_after_payment: true,
            };
        }

        return super.beforeExecuteActionButton(...arguments);
    },
});

// 2. Client action returned directly by AccountPaymentRegister.action_create_payments
registry.category("actions").add("close_mobile_checkout_and_return", async (env) => {
    // First close the payment wizard modal
    await env.services.action.doAction({ type: "ir.actions.act_window_close" });

    // Then close the underlying sale.order modal OR tap the mobile back button to return to calendar.event
    setTimeout(() => {
        const closeBtn = document.querySelector(".modal.show .btn-close");
        if (closeBtn) {
            closeBtn.click();
            return;
        }
        const backBtn = document.querySelector(".o_back_button");
        if (backBtn) {
            backBtn.click();
        }
    }, 150);
});