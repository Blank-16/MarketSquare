"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CircleHelp,
  Clock3,
  CreditCard,
  LifeBuoy,
  MessageSquareText,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useAuthStore } from "@/hooks/useAuthStore";
import { orderService } from "@/services/orderService";
import { supportService } from "@/services/supportService";
import { ApiError } from "@/types/api-error";
import type { SupportCategory } from "@/types/support";

const statusStyle = {
  OPEN: "bg-amber-50 text-amber-800",
  IN_PROGRESS: "bg-blue-50 text-brand-700",
  RESOLVED: "bg-emerald-50 text-success-500",
};

export default function HelpPage() {
  const email = useAuthStore((state) => state.email);
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<SupportCategory>("ORDER");
  const [orderId, setOrderId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const tickets = useQuery({
    queryKey: ["support-tickets"],
    queryFn: () => supportService.list(),
    enabled: Boolean(email),
  });
  const orders = useQuery({
    queryKey: ["orders", "support-picker"],
    queryFn: () => orderService.list(undefined, 0, 50),
    enabled: Boolean(email),
  });
  const createTicket = useMutation({
    mutationFn: supportService.create,
    onSuccess: () => {
      setSubject("");
      setMessage("");
      setOrderId("");
      void queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createTicket.mutate({
      category,
      orderId: orderId || null,
      subject: subject.trim(),
      message: message.trim(),
    });
  }

  return (
    <main>
      <section className="paper-grid border-b border-line bg-[#e5eee7] py-14 sm:py-20">
        <div className="container-shell text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary text-on-primary">
            <LifeBuoy aria-hidden="true" size={23} />
          </span>
          <p className="mt-5 text-xs font-semibold tracking-tight tracking-[0.18em] text-brand-700 uppercase">
            Help center
          </p>
          <h1 className="display-title mx-auto mt-3 max-w-3xl text-4xl leading-tight sm:text-6xl">
            Clear answers, without the runaround.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-ink-700">
            Find delivery, payment, return, and account guidance, or open a support case tied to your order.
          </p>
        </div>
      </section>

      <section className="container-shell -mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "#shipping-returns", icon: Truck, title: "Delivery", body: "Methods, fees, and tracking" },
          { href: "#shipping-returns", icon: RotateCcw, title: "Returns", body: "Eligibility and refunds" },
          { href: "#payments", icon: CreditCard, title: "Payments", body: "Stripe checkout and safety" },
          {
            href: "#contact",
            icon: MessageSquareText,
            title: "Contact support",
            body: "Create and track a case",
          },
        ].map(({ href, icon: Icon, title, body }) => (
          <a key={title} href={href} className="surface-card rounded-2xl p-5 hover:border-brand-500/40">
            <Icon aria-hidden="true" size={22} className="text-brand-600" />
            <h2 className="mt-4 font-semibold tracking-tight">{title}</h2>
            <p className="mt-1 text-xs text-ink-500">{body}</p>
          </a>
        ))}
      </section>

      <section id="shipping-returns" className="container-shell scroll-mt-36 py-14">
        <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="eyebrow">Delivery & returns</p>
            <h2 className="display-title mt-3 text-4xl">What happens after checkout</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="surface-card rounded-3xl p-6">
              <Truck aria-hidden="true" className="text-brand-600" />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Shipping choices</h3>
              <p className="mt-2 text-sm leading-6 text-ink-500">
                Standard delivery is $5.99 and becomes free when the discounted merchandise total is $50 or
                more. Express delivery is $14.99. Current estimates are shown before payment.
              </p>
            </article>
            <article className="surface-card rounded-3xl p-6">
              <PackageCheck aria-hidden="true" className="text-brand-600" />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Tracking</h3>
              <p className="mt-2 text-sm leading-6 text-ink-500">
                Your order timeline appears under Orders. A tracking number is displayed after marketplace
                operations records dispatch.
              </p>
            </article>
            <article className="surface-card rounded-3xl p-6 sm:col-span-2">
              <RotateCcw aria-hidden="true" className="text-brand-600" />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">30-day return window</h3>
              <p className="mt-2 text-sm leading-6 text-ink-500">
                A delivered order can be submitted for return for 30 days from its recorded delivery time.
                Open Orders, choose Request return, and follow the status there. Approved returns are refunded
                to the original Stripe payment; external processing time depends on the payment network.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="payments" className="scroll-mt-36 bg-board py-14 text-white">
        <div className="container-shell grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold tracking-tight tracking-[0.18em] text-accent-400 uppercase">
              Payments & protection
            </p>
            <h2 className="display-title mt-3 text-4xl">The checkout total comes from the server.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">
              Prices, coupons, shipping, and stock are revalidated before MarketSquare creates a hosted Stripe
              Checkout Session. The browser redirect never marks an order paid; only a signed Stripe event
              can.
            </p>
          </div>
          <div className="grid gap-3">
            {[
              { icon: ShieldCheck, text: "Card details stay on Stripe-hosted checkout." },
              { icon: BadgeCheck, text: "Every order keeps immutable item and price snapshots." },
              { icon: Clock3, text: "Cancelled or failed checkout reservations are released safely." },
            ].map(({ icon: Icon, text }) => (
              <p
                key={text}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm"
              >
                <Icon aria-hidden="true" className="shrink-0 text-accent-400" size={20} /> {text}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="container-shell scroll-mt-36 py-14">
        <div className="grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Support cases</p>
            <h2 className="display-title mt-3 text-4xl">Need a person to look?</h2>
            <p className="mt-4 text-sm leading-7 text-ink-500">
              Describe the issue and attach an order when relevant. Replies remain in your account so
              sensitive order details do not need to be repeated in email.
            </p>
          </div>
          {!email ? (
            <div className="surface-card rounded-3xl p-8 text-center">
              <CircleHelp className="mx-auto text-brand-600" size={40} />
              <h3 className="mt-4 text-xl font-semibold tracking-tight">Sign in to contact support</h3>
              <p className="mt-2 text-sm text-ink-500">
                A signed-in case can be linked safely to your orders.
              </p>
              <Link
                href="/login?next=/help#contact"
                className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold tracking-tight text-on-primary"
              >
                Sign in
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              <form
                onSubmit={submit}
                className="surface-card grid gap-4 rounded-3xl p-5 sm:grid-cols-2 sm:p-7"
              >
                <label className="text-sm font-semibold">
                  Topic
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value as SupportCategory)}
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3"
                  >
                    {(["ORDER", "PAYMENT", "RETURN", "ACCOUNT", "PRODUCT", "OTHER"] as const).map((value) => (
                      <option key={value} value={value}>
                        {value.charAt(0) + value.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold">
                  Related order (optional)
                  <select
                    value={orderId}
                    onChange={(event) => setOrderId(event.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3"
                  >
                    <option value="">No order selected</option>
                    {orders.data?.content.map((order) => (
                      <option key={order.id} value={order.id}>
                        #{order.id.slice(0, 8).toUpperCase()}, {order.status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold sm:col-span-2">
                  Subject
                  <input
                    required
                    maxLength={160}
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3"
                  />
                </label>
                <label className="text-sm font-semibold sm:col-span-2">
                  What can we help with?
                  <textarea
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={5}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2"
                  />
                </label>
                {createTicket.isError && (
                  <p role="alert" className="text-sm font-semibold text-danger-500 sm:col-span-2">
                    {createTicket.error instanceof ApiError
                      ? createTicket.error.message
                      : "Your support case could not be created."}
                  </p>
                )}
                {createTicket.isSuccess && (
                  <p role="status" className="text-sm font-semibold text-success-500 sm:col-span-2">
                    Support case created. Updates will appear below.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={createTicket.isPending}
                  className="rounded-full bg-primary px-5 py-3 text-sm font-semibold tracking-tight text-on-primary disabled:opacity-60 sm:col-span-2"
                >
                  {createTicket.isPending ? "Creating case" : "Create support case"}
                </button>
              </form>

              {tickets.data && tickets.data.content.length > 0 && (
                <section className="surface-card rounded-3xl p-5 sm:p-7">
                  <h3 className="text-xl font-semibold tracking-tight">Your support cases</h3>
                  <div className="mt-4 divide-y divide-line">
                    {tickets.data.content.map((ticket) => (
                      <article key={ticket.id} className="py-5 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-semibold tracking-wider text-ink-500 uppercase">
                              {ticket.category}, #{ticket.id.slice(0, 8).toUpperCase()}
                            </p>
                            <h4 className="mt-1 font-semibold tracking-tight">{ticket.subject}</h4>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-[10px] font-semibold tracking-tight ${statusStyle[ticket.status]}`}
                          >
                            {ticket.status.replaceAll("_", " ")}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-ink-500">{ticket.message}</p>
                        {ticket.adminResponse && (
                          <div className="mt-4 rounded-xl bg-brand-50 p-4 text-sm leading-6">
                            <p className="text-[10px] font-semibold tracking-wider text-brand-700 uppercase">
                              Support reply
                            </p>
                            <p className="mt-1">{ticket.adminResponse}</p>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
