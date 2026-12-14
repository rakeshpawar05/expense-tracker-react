const MONTHS_MAP = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export const parseCsvText = (rawText) => {
  const text = (rawText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField !== '' || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) rows.push(currentRow);
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }
  return { headers: rows[0], rows: rows.slice(1) };
};

export const parseCsvDate = (raw, formatHint = 'AUTO') => {
  const s = (raw || '').trim();
  if (!s) return null;

  // ISO yyyy-mm-dd
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD-MMM-YYYY or DD MMM YYYY (e.g. 14-Dec-2026)
  const monNameMatch = s.match(/^(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{2,4})/);
  if (monNameMatch) {
    const mon = MONTHS_MAP[monNameMatch[2].toLowerCase()];
    if (mon) {
      const year = monNameMatch[3].length === 2 ? `20${monNameMatch[3]}` : monNameMatch[3];
      return `${year}-${mon}-${monNameMatch[1].padStart(2, '0')}`;
    }
  }

  // Numeric separated dd/mm/yyyy, dd-mm-yyyy, mm/dd/yyyy
  const slashMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (slashMatch) {
    const p1 = parseInt(slashMatch[1], 10);
    const p2 = parseInt(slashMatch[2], 10);
    const yr = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];

    let day = p1;
    let month = p2;
    if (formatHint === 'MM/DD/YYYY' || (formatHint === 'AUTO' && p2 > 12 && p1 <= 12)) {
      month = p1;
      day = p2;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return null;
};

export const parseCsvAmount = (raw) => {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[₹$,\s]|rs\.?|inr/gi, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num)) return null;
  return Math.round(num);
};

export const guessCategoryFromDescription = (description) => {
  const d = (description || '').toLowerCase();
  if (/swiggy|zomato|restaurant|cafe|coffee|starbucks|dominos|pizza|burger|dinner|lunch|food/.test(d)) {
    return 'Food';
  }
  if (/uber|ola|rapido|metro|irctc|flight|indigo|airlines|fuel|petrol|diesel|toll|Cab/.test(d)) {
    return 'Travel';
  }
  if (/blinkit|zepto|instamart|bigbasket|dmart|grocery|supermarket|vegetables|milk/.test(d)) {
    return 'Grocery';
  }
  if (/amazon|flipkart|myntra|ajio|nykaa|shopping|mall|store/.test(d)) {
    return 'Shopping';
  }
  if (/airtel|jio|vi |vodafone|bescom|electricity|wifi|broadband|rent|water|gas|recharge|bill/.test(d)) {
    return 'Bills';
  }
  if (/netflix|spotify|prime|hotstar|youtube|bookmyshow|pvr|inox|movie/.test(d)) {
    return 'Entertainment';
  }
  if (/pharmacy|apollo|1mg|pharmeasy|hospital|clinic|doctor|gym|cult|health/.test(d)) {
    return 'Health';
  }
  return 'General';
};

const csvEscape = (value) => {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export const sortExpensesChronologically = (expenses = []) =>
  [...expenses].sort((a, b) => {
    const dateA = a?.date || '';
    const dateB = b?.date || '';
    if (dateA !== dateB) {
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateA.localeCompare(dateB);
    }
    return (Number(a?.id) || 0) - (Number(b?.id) || 0);
  });

export const exportExpensesToCsv = (expenses = [], filename = 'expenseflow-statement.csv') => {
  const sortedExpenses = sortExpensesChronologically(expenses);
  const headers = [
    'Date',
    'Description',
    'Category',
    'Event',
    'Payment Method',
    'Total Paid (INR)',
    'Reimbursable Split (INR)',
    'Net Personal Spend (INR)',
    'Split Settled',
  ];

  const lines = [headers.join(',')];
  sortedExpenses.forEach((e) => {
    const gross = e.amount ?? 0;
    const reimb = e.reimbursableAmount ?? 0;
    const net = e.netAmount ?? Math.max(0, gross - reimb);
    const payMethod =
      e.paymentMode === 'CREDIT_CARD'
        ? e.creditCardName
          ? `Credit Card (${e.creditCardName})`
          : 'Credit Card'
        : 'Bank / UPI / Cash';

    lines.push(
      [
        e.date || '',
        e.description || '',
        e.categoryName || 'General',
        e.eventName || '',
        payMethod,
        gross,
        reimb,
        net,
        reimb > 0 ? (e.reimbursed ? 'Yes' : 'Pending') : 'N/A',
      ]
        .map(csvEscape)
        .join(',')
    );
  });

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const htmlEscape = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const openPrintableStatement = ({ title, subtitle, expenses = [], targetWindow = null }) => {
  const win = targetWindow || window.open('', '_blank', 'width=960,height=720');
  if (!win) {
    alert('Please allow pop-ups in your browser to save or print the PDF statement.');
    return;
  }

  const sortedExpenses = sortExpensesChronologically(expenses);
  const totalPaid = sortedExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const totalNet = sortedExpenses.reduce(
    (sum, e) => sum + (e.netAmount ?? Math.max(0, (e.amount || 0) - (e.reimbursableAmount || 0))),
    0
  );
  const cardTotal = sortedExpenses
    .filter((e) => e.paymentMode === 'CREDIT_CARD')
    .reduce((sum, e) => sum + (e.amount || 0), 0);

  const rowsHtml = sortedExpenses
    .map((e) => {
      const gross = e.amount || 0;
      const reimb = e.reimbursableAmount || 0;
      const net = e.netAmount ?? Math.max(0, gross - reimb);
      const payLabel =
        e.paymentMode === 'CREDIT_CARD'
          ? `Card: ${e.creditCardName || 'Credit Card'}`
          : 'Bank / UPI';
      return `
        <tr>
          <td>${htmlEscape(e.date)}</td>
          <td>${htmlEscape(e.description)}</td>
          <td>${htmlEscape(e.categoryName || 'General')}</td>
          <td>${htmlEscape(payLabel)}</td>
          <td style="text-align:right">₹${gross.toLocaleString('en-IN')}</td>
          <td style="text-align:right">${
            reimb > 0
              ? `₹${net.toLocaleString('en-IN')} <small>(Split ₹${reimb.toLocaleString('en-IN')})</small>`
              : `₹${net.toLocaleString('en-IN')}`
          }</td>
        </tr>
      `;
    })
    .join('');

  win.document.open();
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${htmlEscape(title)} — ExpenseFlow Statement</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 32px; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
          .brand { font-size: 12px; font-weight: 700; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.08em; }
          h1 { margin: 4px 0 0; font-size: 22px; }
          .sub { color: #64748b; font-size: 12px; margin-top: 4px; }
          .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
          .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; }
          .card span { font-size: 11px; color: #64748b; display: block; }
          .card strong { font-size: 16px; margin-top: 4px; display: block; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #f1f5f9; color: #334155; text-align: left; padding: 9px 10px; border-bottom: 1px solid #cbd5e1; }
          td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
          @media print { body { margin: 12px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">ExpenseFlow Statement</div>
            <h1>${htmlEscape(title)}</h1>
            <div class="sub">${htmlEscape(subtitle || '')} &bull; Generated ${htmlEscape(new Date().toLocaleDateString('en-IN'))}</div>
          </div>
        </div>
        <div class="summary">
          <div class="card"><span>Transactions</span><strong>${sortedExpenses.length}</strong></div>
          <div class="card"><span>Total Paid</span><strong>₹${totalPaid.toLocaleString('en-IN')}</strong></div>
          <div class="card"><span>Net Personal Spend</span><strong>₹${totalNet.toLocaleString('en-IN')}</strong></div>
          <div class="card"><span>Credit Card Spend</span><strong>₹${cardTotal.toLocaleString('en-IN')}</strong></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Method</th>
              <th style="text-align:right">Paid</th>
              <th style="text-align:right">My Share</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <script>
          if (document.readyState === 'complete') {
            setTimeout(function () { window.print(); }, 100);
          } else {
            window.addEventListener('load', function () { window.print(); });
          }
        </script>
      </body>
    </html>
  `);
  win.document.close();
};
