from odoo import models

class AccountPaymentRegister(models.TransientModel):
    _inherit = 'account.payment.register'

    def action_create_payments(self):
        res = super().action_create_payments()
        if self.env.context.get('close_after_payment'):
            return {
                'type': 'ir.actions.client',
                'tag': 'close_mobile_checkout_and_return',
            }
        return res