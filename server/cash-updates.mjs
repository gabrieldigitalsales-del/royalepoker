const reasons = {
  grantChips: "Crédito de fichas",
  moderate: "Crédito administrativo",
  register: "Abertura da carteira",
  cloud: "Abertura da carteira",
  create: "Entrada na mesa",
  sit: "Buy-in",
  leave: "Saída da mesa",
  close: "Encerramento da mesa",
  rebuy: "Adição de fichas",
  buyShop: "Compra na loja",
  cashier: "Transferência do caixa",
  enroll: "Inscrição",
  withdraw: "Cancelamento da inscrição",
  deal: "Recarga automática",
};
export function recordWallets(before, next, command) {
  for (const [id, user] of Object.entries(next.users)) {
    let balance = before.users[id]?.wallet ?? 0;
    const fee = (user.rakeEarned ?? 0) - (before.users[id]?.rakeEarned ?? 0);
    const add = (amount, reason) => {
      if (!amount) return;
      balance += amount;
      (user.walletLog ??= []).push({ at: Date.now(), amount, balance, reason });
    };
    add(fee, "Rake administrativo");
    add(user.wallet - balance, reasons[command] ?? "Acerto da sessão");
  }
}
export function rakeReport(hands) {
  return Object.values(hands)
    .filter((h) => h.frames.at(-1).rake > 0)
    .sort((a, b) => b.ended - a.ended)
    .slice(0, 100)
    .map((h) => {
      const f = h.frames.at(-1);
      return {
        id: h.id,
        name: h.name,
        number: h.number,
        at: h.ended,
        gross: f.grossPot,
        fee: f.rake,
        percent: f.rakePercent ?? (f.grossPot ? Math.round(f.rake * 10000 / f.grossPot) / 100 : null),
        distributed: f.payouts.reduce((a, b) => a + b, 0),
      };
    });
}

/**
 * Complete, paginated private audit of every archived hand (including rake=0).
 * No artificial 100-hand or 30-hand truncation. Old hand records are read
 * defensively; only the authenticated, unlocked administrator calls this API.
 */
export function rakeAuditReport(hands, opts = {}) {
  const page = Math.max(1, Math.floor(Number(opts.page) || 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(Number(opts.pageSize) || 20)));
  const search = String(opts.search ?? "").trim().toLocaleLowerCase("pt-BR").slice(0, 100);
  const onlyCharged = opts.onlyCharged === true;
  const all = Object.values(hands)
    .filter(h => h && Array.isArray(h.frames) && h.frames.length && h.frames.at(-1)?.finished)
    .map(h => {
      const f = h.frames.at(-1);
      const payouts = Array.isArray(f.payouts) ? f.payouts : [];
      const fee = Math.max(0, Number(f.rake) || 0);
      const distributed = payouts.reduce((a, b) => a + (Number(b) || 0), 0);
      const gross = Number.isFinite(f.grossPot) ? f.grossPot : distributed + fee;
      const appliedPercent = Number.isInteger(f.rakePercent)
        ? f.rakePercent : (Number.isInteger(h.rakePercent) ? h.rakePercent : null);
      const players = (h.players ?? []).map((p, i) => ({
        id: p.id, name: p.name, grossWon: (Number(payouts[i]) || 0) + (Number(f.rakeShares?.[i]) || 0),
        netWon: Number(payouts[i]) || 0, fee: Number(f.rakeShares?.[i]) || 0,
      }));
      return {
        id: h.id, room: h.room ?? null, name: h.name ?? "Mesa",
        number: h.number ?? null, at: h.ended ?? h.started ?? 0,
        game: h.game ?? "desconhecido", tour: !!h.tour,
        gross, fee, percent: appliedPercent, distributed,
        players, winnerNames: players.filter(x => x.netWon > 0).map(x => x.name),
      };
    })
    .sort((a, b) => b.at - a.at || String(b.id).localeCompare(String(a.id)));
  const filtered = all.filter(h =>
    (!onlyCharged || h.fee > 0) &&
    (!search || [h.id, h.room, h.name, h.game, String(h.number),
      ...h.players.map(p => p.name)].some(x =>
      String(x ?? "").toLocaleLowerCase("pt-BR").includes(search))));
  const total = filtered.length;
  return {
    page, pageSize, total, pages: Math.max(1, Math.ceil(total / pageSize)),
    hands: filtered.slice((page - 1) * pageSize, page * pageSize),
    allArchivedHands: all.length,
    chargedArchivedHands: all.filter(h => h.fee > 0).length,
  };
}
