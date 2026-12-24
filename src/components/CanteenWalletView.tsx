import React, { useState } from 'react';
import { Utensils, CreditCard, Plus, ArrowUpRight, ArrowDownLeft, ShieldCheck, QrCode, CheckCircle2, History } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface CanteenWalletViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const CanteenWalletView: React.FC<CanteenWalletViewProps> = ({ activeUser, activeSchool }) => {
  const [balance, setBalance] = useState(380.0);
  const [dailyLimit, setDailyLimit] = useState(60.0);
  const [topUpAmount, setTopUpAmount] = useState('150');
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [transactions, setTransactions] = useState([
    { id: 'tx-1', item: 'Chicken Wrap & 100% Fruit Juice', amount: -42.0, time: 'Today, 12:30 PM', vendor: 'North Tuckshop Point of Sale', status: 'Completed' },
    { id: 'tx-2', item: 'Parent Card Top-Up (PayFast/Visa)', amount: 200.0, time: 'Yesterday, 06:45 PM', vendor: 'Online Portal', status: 'Credited' },
    { id: 'tx-3', item: 'STEAM Lab Stationery Kit', amount: -35.0, time: '22 Dec 2026, 09:15 AM', vendor: 'School Supply Desk', status: 'Completed' },
  ]);

  const tuckshopMenu = [
    { id: 'm-1', name: 'Fresh Toasted Cheese & Tomato', price: 28.0, category: 'Meals', available: true },
    { id: 'm-2', name: 'Grilled Chicken & Salad Wrap', price: 38.0, category: 'Meals', available: true },
    { id: 'm-3', name: 'Cold Pressed Fruit Juice (330ml)', price: 16.0, category: 'Drinks', available: true },
    { id: 'm-4', name: 'Apple & Cheddar Snack Pack', price: 18.0, category: 'Healthy Snacks', available: true },
  ];

  const handleTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(topUpAmount) || 0;
    if (val <= 0) return;
    setBalance((prev) => prev + val);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        item: `Parent Card Top-Up (ZAR ${val})`,
        amount: val,
        time: 'Just now',
        vendor: 'Instant Payment Gateway',
        status: 'Credited',
      },
      ...prev,
    ]);
    setShowTopUpModal(false);
    setNotice(`Successfully topped up ZAR ${val.toFixed(2)} to student tuckshop cashless wallet!`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Utensils className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Digital Canteen &amp; Cashless Student Wallet
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cashless tuckshop POS purchases, parent balance top-up, daily meal limits, and QR ID card checkout for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTopUpModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Top-Up Wallet Balance
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Available Wallet Balance</div>
          <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">
            R {balance.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-500">Linked to Student ID Card QR</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Spending Limit</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-slate-100">
            R {dailyLimit.toFixed(2)}
          </div>
          <div className="text-[11px] text-[#3B5BDB] font-medium">Protects against overspending</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-1 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">POS Card Security</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="w-6 h-6 text-emerald-600" aria-hidden="true" />
            Encrypted
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold">Tuckshop scan active</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Itemized Menu & Nutritional Items */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Utensils className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Healthy Campus Canteen &amp; Tuckshop Menu
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {tuckshopMenu.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.name}</div>
                  <span className="text-[10px] text-slate-500">{item.category}</span>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs font-bold text-[#3B5BDB] dark:text-[#7493FF]">
                    R {item.price.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-semibold">In Stock</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live QR Card Identifier */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 flex flex-col justify-between shadow-xs">
          <div className="space-y-3 text-center">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tap &amp; Pay QR Card</h2>
            <div className="p-4 mx-auto w-40 h-40 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-xs">
              <QrCode className="w-32 h-32 text-slate-900" aria-hidden="true" />
            </div>
            <div className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
              ID: {activeUser?.id?.slice(0, 10).toUpperCase() || 'STU-2026-99'}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Students present this badge barcode at the canteen checkout scanner to purchase meals instantly.
            </p>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <History className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
          Recent Cashless Wallet Transactions
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Vendor / Location</th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3 font-mono text-right">Amount (ZAR)</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">{tx.item}</td>
                  <td className="py-3 px-3 text-slate-500">{tx.vendor}</td>
                  <td className="py-3 px-3 text-slate-500">{tx.time}</td>
                  <td className={`py-3 px-3 font-mono font-bold text-right ${tx.amount > 0 ? 'text-emerald-600' : 'text-slate-900 dark:text-slate-100'}`}>
                    {tx.amount > 0 ? `+R ${tx.amount.toFixed(2)}` : `-R ${Math.abs(tx.amount).toFixed(2)}`}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-emerald-600">{tx.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showTopUpModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleTopUp}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Top-Up Student Wallet</h3>
            <p className="text-xs text-slate-500">
              Add funds immediately via credit card, debit card, or instant bank transfer.
            </p>
            <div>
              <label htmlFor="top-amt" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Top-Up Amount (ZAR)
              </label>
              <input
                id="top-amt"
                type="number"
                min="10"
                required
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTopUpModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-xs"
              >
                Confirm &amp; Pay
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
