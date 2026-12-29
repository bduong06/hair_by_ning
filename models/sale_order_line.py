from odoo import api, models, _
from odoo.exceptions import UserError

class SaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    @api.ondelete(at_uninstall=False)
    def _unlink_except_confirmed(self):
        # Allow deleting uninvoiced, non-downpayment lines on confirmed ('sale') orders.
        # Still protect down payments, already-invoiced lines, and locked ('done') orders.
        blocked_lines = self.filtered(
            lambda l: l.state == 'cancel'
            or l.order_id.locked
            or (l.state == 'sale' and (l.is_downpayment or l.qty_invoiced > 0))
        )
        if blocked_lines:
            raise UserError(_(
                "You cannot delete a line that has already been invoiced, "
                "is a down payment, or belongs to a locked order."
            ))