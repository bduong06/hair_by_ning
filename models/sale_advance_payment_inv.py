import ast
from typing import Any
from odoo import models


class SaleAdvancePaymentInv(models.TransientModel):
    _inherit = 'sale.advance.payment.inv'

    def create_invoices(self):

        action: dict[str, Any] | Any = super().create_invoices()
        if (
            self.env.context.get('is_small')
            and isinstance(action, dict)
            and action.get('res_id')
        ):
            action['target'] = 'new'
            raw_ctx = action.get('context')
            if isinstance(raw_ctx, str):
                ctx = ast.literal_eval(raw_ctx)
            elif isinstance(raw_ctx, dict):
                ctx = dict(raw_ctx)
            else:
                ctx = {}
            ctx['close_after_payment'] = True
            action['context'] = ctx

        return action