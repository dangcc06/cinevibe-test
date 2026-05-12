import type { TicketInvoice } from '@/store/slices/cinemaSlice';
import type { InvoiceFood } from '@/store/slices/cinemaSlice';

function money(n: number) {
  return `${n.toLocaleString('vi-VN')} ₫`;
}

export function buildTicketInvoiceBody(inv: TicketInvoice): string {
  const tickets = inv.items.filter((i) => i.kind === 'ticket');
  const foods = inv.items.filter((i) => i.kind === 'food') as {
    kind: string;
    code: string;
    name: string;
    size: string;
    unitPrice: number;
    qty: number;
    discount: string;
    lineTotal: number;
  }[];

  const ticketRows = tickets
    .map(
      (line) => `<tr>
    <td>${esc(line.movieTitle ?? '')}</td>
    <td>${esc(line.roomName ?? '')}</td>
    <td>${esc(line.showtime ?? '')}</td>
    <td>${esc(line.seat ?? '')}</td>
    <td>${esc(String(line.discount ?? ''))}</td>
    <td class="num">${money(Number(line.price) || 0)}</td>
  </tr>`,
    )
    .join('');

  const foodRows = foods
    .map(
      (line) => `<tr>
    <td>${esc(line.code)}</td>
    <td>${esc(line.name)}</td>
    <td>${esc(line.size)}</td>
    <td class="num">${line.qty}</td>
    <td>${esc(line.discount)}</td>
    <td class="num">${money(line.lineTotal)}</td>
  </tr>`,
    )
    .join('');

  let sections = '';
  if (tickets.length) {
    sections += `<div class="section-title">Vé xem phim</div>
<table>
  <thead><tr><th>Phim</th><th>Phòng</th><th>Suất</th><th>Ghế</th><th>Ưu đãi</th><th class="num">Giá</th></tr></thead>
  <tbody>${ticketRows}</tbody>
</table>`;
  }
  if (foods.length) {
    sections += `<div class="section-title">Dịch vụ kèm</div>
<table>
  <thead><tr><th>Mã</th><th>Tên</th><th>Size</th><th class="num">SL</th><th>KM</th><th class="num">Thành tiền</th></tr></thead>
  <tbody>${foodRows}</tbody>
</table>`;
  }

  return `
<div class="brand"><h1>HÓA ĐƠN VÉ & DỊCH VỤ</h1><p>Rạp chiếu phim</p></div>
<div class="meta">
  <span><strong>Mã HĐ:</strong> ${esc(inv.id)}</span>
  <span><strong>Thời gian:</strong> ${esc(new Date(inv.paidAt).toLocaleString('vi-VN'))}</span>
</div>
${inv.customerName ? `<div class="meta"><span><strong>Khách:</strong> ${esc(inv.customerName)}</span></div>` : ''}
${sections}
<table><tbody><tr class="total-row"><td colspan="5">Tổng thanh toán</td><td class="num">${money(inv.total)}</td></tr></tbody></table>
`;
}

export function buildFoodInvoiceBody(inv: InvoiceFood): string {
  const rows = inv.items
    .map(
      (line) => `<tr>
    <td>${esc(line.code)}</td>
    <td>${esc(line.name)}</td>
    <td>${esc(line.size)}</td>
    <td class="num">${money(line.unitPrice)}</td>
    <td class="num">${line.qty}</td>
    <td>${esc(line.discount)}</td>
    <td class="num">${money(line.lineTotal)}</td>
  </tr>`,
    )
    .join('');

  return `
<div class="brand"><h1>HÓA ĐƠN DỊCH VỤ</h1><p>Đồ ăn & thức uống</p></div>
<div class="meta">
  <span><strong>Mã HĐ:</strong> ${esc(inv.id)}</span>
  <span><strong>Thời gian:</strong> ${esc(new Date(inv.paidAt).toLocaleString('vi-VN'))}</span>
</div>
${inv.customerName ? `<div class="meta"><span><strong>Khách:</strong> ${esc(inv.customerName)}</span></div>` : ''}
<table>
  <thead><tr><th>Mã</th><th>Tên</th><th>Size</th><th class="num">Đơn giá</th><th class="num">SL</th><th>KM</th><th class="num">Thành tiền</th></tr></thead>
  <tbody>${rows}</tbody>
  <tbody><tr class="total-row"><td colspan="6">Tổng cộng</td><td class="num">${money(inv.total)}</td></tr></tbody>
</table>
`;
}

function esc(s: string) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
