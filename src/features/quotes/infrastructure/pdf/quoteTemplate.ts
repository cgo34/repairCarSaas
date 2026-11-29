import { OrganizationProfileDto } from '@/features/organizations/application/dtos/OrganizationProfileDto';
import type { PdfRenderOptions } from '@/shared/application/ports/IPdfGenerator';
import { LineItemDto } from '@/features/lineItems/application/dtos/LineItemDto';
import { QuoteDto } from '@/features/quotes/application/dtos/QuoteDto';
import { i18n } from '@/app/i18n';
import { intlLocale } from '@/app/i18n/formatters';
import { translateCode } from '@/app/i18n/translateCode';
import brandLogoUrl from '@/assets/images/logos/logo_car-dent-repair.png';

const t = (key: string, params: Record<string, unknown> = {}): string =>
  i18n.global.t(`quotes.pdf.${key}`, params) as string;

export const buildQuoteHtmlTemplate = (quote: QuoteDto, lines: LineItemDto[], company: OrganizationProfileDto | null, options: PdfRenderOptions = { showBranding: true }): string => {
  const c = company ?? {} as Partial<OrganizationProfileDto>;

  const totalHT = lines.reduce((sum, l) => sum + l.price, 0);
  const totalStripping = lines.reduce((sum, l) => sum + (l.dentRemovalPrice ?? 0), 0);
  const taxRate = quote.country === 'CH' ? 0.08 : 0;
  const tva = (totalHT + totalStripping) * taxRate;
  const totalTTC = totalHT + totalStripping + tva;
  const currencySymbol = quote.currency === 'EUR' ? '€' : (quote.currency ?? 'EUR');

  const quoteDate = new Date(quote.startDate).toLocaleDateString(intlLocale());
  const validUntil = (() => {
    const d = new Date(quote.startDate);
    d.setDate(d.getDate() + 30);
    return d.toLocaleDateString(intlLocale());
  })();

  const companyDisplay = c.company_name || t('yourCompany');
  const customerName = quote.garageName || quote.garage?.name || '';
  const customerAddress = quote.garageAddress || quote.garage?.address || '';
  const customerCity = [quote.garageZipCode || quote.garage?.zip_code, quote.garageCity || quote.garage?.city].filter(Boolean).join(' ');
  const tech = quote.assignedMember?.users;
  const technicianName = [tech?.first_name, tech?.last_name].filter(Boolean).join(' ') || tech?.full_name || '';
  const technicianPhone = tech?.phone || '';
  const technicianEmail = tech?.email || '';
  const legalLine = [
    c.siret ? `${t('siret')} : ${c.siret}` : '',
    c.tva_number ? `${t('vatNumber')} : ${c.tva_number}` : '',
    c.legal_form ? `${c.legal_form}${c.capital ? ` - ${t('capital')} : ${c.capital}` : ''}` : '',
  ].filter(Boolean).join(' · ');

  const linesHtml = quote.isForfait
    ? `<tr>
        <td colspan="3" style="font-style:italic;">${t('flatRate')}</td>
        <td class="r">${(quote.forfaitAmount ?? 0).toFixed(2)} ${currencySymbol}</td>
      </tr>`
    : lines.map(line => `
        <tr>
          <td>${line.bodyPart ? translateCode('bodyParts', line.bodyPart.code, line.bodyPart.name) : '-'}</td>
          <td class="c">${(line.impactCount25 ?? 0) + (line.impactCount35 ?? 0)}</td>
          <td>${line.repairType ? translateCode('repairTypes', line.repairType.code, line.repairType.name) : '-'}</td>
          <td class="r">${line.price.toFixed(2)} ${currencySymbol}</td>
        </tr>
      `).join('');

  const totalsHtml = quote.isForfait
    ? `<tr class="grand">
        <td>${t('total')}</td>
        <td class="r">${(quote.forfaitAmount ?? 0).toFixed(2)} ${currencySymbol}</td>
      </tr>`
    : `
      <tr><td>${t('totalHT')}</td><td class="r">${totalHT.toFixed(2)} ${currencySymbol}</td></tr>
      <tr><td>${t('stripping')}</td><td class="r">${totalStripping.toFixed(2)} ${currencySymbol}</td></tr>
      <tr><td>${t('baseHT')}</td><td class="r">${(totalHT + totalStripping).toFixed(2)} ${currencySymbol}</td></tr>
      ${taxRate > 0 ? `<tr><td>${t('vat', { rate: taxRate * 100 })}</td><td class="r">${tva.toFixed(2)} ${currencySymbol}</td></tr>` : ''}
      <tr class="grand">
        <td>${t('totalTTC')}</td>
        <td class="r">${totalTTC.toFixed(2)} ${currencySymbol}</td>
      </tr>
    `;

  const tvaNote = !c.tva_number
    ? t('vatFranchise')
    : taxRate > 0
      ? t('vatSwiss', { rate: taxRate * 100 })
      : t('vatReverseCharge');

  const legalParts = [
    t('legalBeforeWork'),
    c.late_payment_penalty ? `${t('latePenalty')} : ${c.late_payment_penalty}.` : '',
    c.recovery_fee ? `${t('recoveryFee')} : ${c.recovery_fee}.` : '',
    t('legalNoDiscount'),
  ].filter(Boolean).join(' ');

  const contactLine = [c.phone, c.email].filter(Boolean).join(' - ');

  return `<!DOCTYPE html>
<html lang="${i18n.global.locale.value}">
<head>
  <meta charset="UTF-8"/>
  <title>${t('title')} ${quote.quoteNumber}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; }

    .page {
      width: 794px;
      min-height: 1122px;
      display: flex;
      flex-direction: column;
      background: #fff;
      font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
      font-size: 12px;
      color: #111827;
    }
    .accent { height: 8px; background: linear-gradient(90deg, #0b1f4d, #2563eb); }

    .head { display: flex; justify-content: space-between; align-items: flex-start; padding: 18px 40px 10px; }
    .brand h1 { margin: 0 0 2px; font-size: 18px; color: #0b1f4d; }
    .brand div { color: #6b7280; line-height: 1.5; font-size: 10.5px; }
    .doc { text-align: right; }
    .lg-head { display: block; margin-top: 2px; color: #9ca3af; font-size: 9.5px; }
    .doc .type { font-size: 24px; font-weight: 800; letter-spacing: 3px; color: #0b1f4d; margin: 0; line-height: 1.1; }
    .doc .num {
      display: inline-block; margin-top: 4px; background: #eff4ff; color: #2563eb;
      font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 11px;
    }
    .dates { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin-top: 4px; color: #6b7280; font-size: 10px; }
    .dates b { margin-left: 4px; color: #111827; font-size: 11px; }

    .content { flex: 1; padding: 0 40px 12px; }

    .cards { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin: 6px 0 14px; }
    .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 12px; line-height: 1.45; }
    .card h3 { margin: 0 0 3px; font-size: 9px; letter-spacing: 1px; text-transform: uppercase; color: #2563eb; }
    .card .n { font-weight: 700; font-size: 12px; }
    .card .l { color: #4b5563; font-size: 10.5px; }
    .card .lg { margin-top: 3px; color: #9ca3af; font-size: 9.5px; }

    table { width: 100%; border-collapse: collapse; }
    .lines th {
      text-align: left; font-size: 9px; letter-spacing: 1px; text-transform: uppercase;
      color: #6b7280; padding: 6px 10px; border-bottom: 2px solid #0b1f4d;
    }
    .lines td { padding: 7px 10px; border-bottom: 1px solid #f0f1f4; font-size: 11.5px; }
    .r { text-align: right; }
    .c { text-align: center; }
    .lines th.r { text-align: right; }
    .lines th.c { text-align: center; }

    .tot { width: 270px; margin: 12px 0 0 auto; }
    .tot td { padding: 4px 10px; color: #4b5563; font-size: 11.5px; }
    .tot td.r { color: #111827; font-weight: 500; }
    .tot .grand td { background: #0b1f4d; color: #fff; font-weight: 800; font-size: 13px; padding: 8px 10px; }
    .note { margin-top: 6px; color: #9ca3af; font-style: italic; font-size: 9.5px; text-align: right; }

    .legal-wrap { padding: 0 40px 12px; }
    .legal {
      padding: 8px 12px; border-left: 3px solid #2563eb; background: #f8faff;
      color: #4b5563; font-size: 10px; line-height: 1.5; border-radius: 0 8px 8px 0;
    }

    .footer {
      background: #f3f4f8; border-top: 1px solid #e5e7eb; padding: 12px 40px;
      display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 24px;
    }
    .footer h4 { margin: 0 0 5px; font-size: 9px; letter-spacing: 1px; text-transform: uppercase; color: #0b1f4d; }
    .footer p { margin: 1px 0; font-size: 10px; color: #4b5563; line-height: 1.5; }
    .sig {
      border: 1px dashed #9ca3af; border-radius: 8px; min-height: 52px; padding: 6px 10px;
      color: #9ca3af; font-size: 9.5px; background: #fff;
    }

    .bottom {
      background: #f3f4f8; padding: 6px 40px 10px; display: flex; justify-content: space-between;
      align-items: center; border-top: 1px solid #e5e7eb;
    }
    .bottom .thanks { font-weight: 700; color: #0b1f4d; letter-spacing: 1px; font-size: 11px; }
    .brand-free { display: flex; align-items: center; gap: 8px; color: #6b7280; font-size: 9.5px; }
    .brand-free img { height: 22px; }
  </style>
</head>
<body>
<div class="page">
  <div class="accent"></div>

  <div class="head">
    <div class="brand">
      <h1>${companyDisplay}</h1>
      <div>
        ${c.address ? `${c.address}<br>` : ''}
        ${(c.zip_code || c.city) ? `${c.zip_code ?? ''} ${c.city ?? ''}<br>` : ''}
        ${contactLine}
        <span class="lg-head">${legalLine}</span>
      </div>
    </div>
    <div class="doc">
      <p class="type">${t('docType')}</p>
      <span class="num">${t('number')} ${quote.quoteNumber}</span>
      <div class="dates">
        <span>${t('date')}<b>${quoteDate}</b></span>
        <span>${t('validUntil')}<b>${validUntil}</b></span>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="cards">
      <div class="card">
        <h3>${t('company')}</h3>
        <div class="n">${technicianName || companyDisplay}</div>
        <div class="l">
          ${technicianPhone ? `${technicianPhone}<br>` : ''}
          ${technicianEmail}
        </div>
      </div>
      <div class="card">
        <h3>${t('customer')}</h3>
        <div class="n">${customerName}</div>
        <div class="l">
          ${customerAddress ? `${customerAddress}<br>` : ''}
          ${customerCity}
        </div>
      </div>
      <div class="card">
        <h3>${t('vehicle')}</h3>
        <div class="n">${quote.carBrand || '—'}${quote.carYear ? ` - ${quote.carYear}` : ''}</div>
        <div class="l">${t('plate')} : ${quote.carImmatriculation || '—'}</div>
      </div>
    </div>

    <table class="lines">
      <thead>
        <tr>
          <th>${t('colItem')}</th>
          <th class="c">${t('colImpacts')}</th>
          <th>${t('colRepairType')}</th>
          <th class="r">${t('colPriceHT')}</th>
        </tr>
      </thead>
      <tbody>${linesHtml}</tbody>
    </table>

    <table class="tot">
      ${totalsHtml}
    </table>
    <div class="note">${tvaNote}</div>
  </div>

  <div class="legal-wrap"><div class="legal">${legalParts}</div></div>

  <div class="footer">
    <div>
      <h4>${t('paymentInfo')}</h4>
      ${c.company_name ? `<p>${t('name')} : ${c.company_name}</p>` : ''}
      ${c.iban ? `<p>IBAN : ${c.iban}</p>` : ''}
      ${c.bic ? `<p>Swift/BIC : ${c.bic}</p>` : ''}
      ${!c.iban ? `<p style="font-style:italic;">${t('fillInSettings')}</p>` : ''}
    </div>
    <div>
      <h4>${t('terms')}</h4>
      <p>${t('validity')}</p>
      <p>${t('paymentDelay', { days: c.payment_delay ?? 30 })}</p>
    </div>
    <div>
      <h4>${t('approval')}</h4>
      <div class="sig">${t('date1')} :<br><br>${t('signatureHint')}</div>
    </div>
  </div>

  <div class="bottom">
    <div class="thanks">${t('thanks')}</div>
    ${options.showBranding ? `<div class="brand-free">${t('brandingNote')} <img src="${brandLogoUrl}" alt="CarDentRepair"/></div>` : ''}
  </div>
</div>
</body>
</html>`;
};
