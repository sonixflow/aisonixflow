import { flw } from "@/lib/flutterwave";
import { adminClient } from "@/lib/supabase";
/** The only route to "paid": ask Flutterwave, then let the database check the amount. */
export async function settle(transactionId: number) {
  const tx = await flw(`/transactions/${transactionId}/verify`);
  if (tx.status !== "successful" || !/^[0-9a-f-]{36}$/.test(tx.tx_ref)) return;
  const { error } = await adminClient().rpc("confirm_payment", { p_payment: tx.tx_ref, p_tx: String(tx.id), p_amount: tx.amount, p_currency: tx.currency });
  if (error) throw error;
}
