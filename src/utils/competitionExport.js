import { normalizeArabicDigits } from './mobileHelpers';

export const CATEGORY_LABELS = {
  general: 'عامة',
  one_part: 'جزء واحد',
  two_parts: 'جزءان',
  five_parts: 'خمسة أجزاء',
  ten_parts: 'عشرة أجزاء',
  fifteen_parts: 'خمسة عشر جزءاً',
  full_quran: 'القرآن الكريم كاملاً',
};

export const getGradeInfo = (percentage) => {
  const pct = Number(percentage) || 0;
  if (pct >= 90) return { label: 'ممتاز', bg: 'success' };
  if (pct >= 80) return { label: 'جيد جداً', bg: 'primary' };
  if (pct >= 70) return { label: 'جيد', bg: 'info' };
  if (pct >= 55) return { label: 'مقبول', bg: 'warning', text: 'dark' };
  return { label: 'يحتاج إلى مراجعة', bg: 'danger' };
};

export const getRankLabel = (rank) => {
  if (rank === 1) return 'المركز الأول 🥇';
  if (rank === 2) return 'المركز الثاني 🥈';
  if (rank === 3) return 'المركز الثالث 🥉';
  return rank ? `المركز ${rank}` : '-';
};

/**
 * Formats local Egyptian / Gulf / international phone numbers for wa.me links.
 * Examples:
 * - "01012345678" -> "201012345678" (Egypt default)
 * - "+20 10 1234 5678" -> "201012345678"
 * - "0501234567" -> "966501234567" (Saudi)
 */
export const formatWhatsAppPhone = (rawPhone) => {
  if (!rawPhone) return '';
  let digits = normalizeArabicDigits(rawPhone).replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  // Egyptian mobile number: 010/011/012/015 + 8 digits (11 digits total)
  if (digits.length === 11 && digits.startsWith('01')) {
    return `2${digits}`;
  }
  // Egyptian mobile entered without leading 0: 10/11/12/15 + 8 digits (10 digits)
  if (digits.length === 10 && /^1[0125]/.test(digits)) {
    return `20${digits}`;
  }
  // Saudi mobile number: 05xxxxxxxx (10 digits)
  if (digits.length === 10 && digits.startsWith('05')) {
    return `966${digits.slice(1)}`;
  }
  return digits;
};

export const buildWhatsAppResultMessage = ({ competition, participantName, result }) => {
  const maxScore = Number(result.maxScore) || 100;
  const rawScore = Number(result.score) || 0;
  const percentage =
    result.percentage !== undefined
      ? Number(result.percentage)
      : maxScore > 0
        ? Math.round((rawScore / maxScore) * 100)
        : 0;
  const grade = result.grade || getGradeInfo(percentage).label;
  const rankText = result.rank ? getRankLabel(result.rank) : null;
  const categoryLabel = CATEGORY_LABELS[competition.category] || 'عامة';

  const lines = [
    'السلام عليكم ورحمة الله وبركاته 🌿',
    '*دار الصديق أبي بكر — جمعية دعوة الحق (فرع الزرقا)*',
    '',
    `🏆 *إشعار نتيجة مسابقة:* ${competition.title}`,
    `📅 *التاريخ:* ${competition.date || '-'}`,
    `📖 *الفئة:* ${categoryLabel} (${competition.parts || 1} ${(competition.parts || 1) === 1 ? 'جزء' : 'أجزاء'})`,
    `👤 *اسم المتسابق:* ${participantName}`,
    `✅ *الدرجة:* ${rawScore} / ${maxScore} (${percentage}%)`,
    `⭐ *التقدير:* ${grade}`,
  ];

  if (rankText) {
    lines.push(`🏅 *الترتيب:* ${rankText}`);
  }

  if (result.notes && result.notes.trim()) {
    lines.push(`📝 *ملاحظات المحفظ:* ${result.notes.trim()}`);
  }

  lines.push('');
  lines.push('بارك الله فيكم ونفع بكم، وجعلكم من أهل القرآن وخاصته 🤍');

  return lines.join('\n');
};

export const buildWhatsAppUrl = ({ phone, competition, participantName, result }) => {
  const formatted = formatWhatsAppPhone(phone);
  if (!formatted) return null;
  const message = buildWhatsAppResultMessage({ competition, participantName, result });
  return `https://api.whatsapp.com/send?phone=${formatted}&text=${encodeURIComponent(message)}`;
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderSingleExamSheet = ({ competition, participantName = '', includeAnswers = false, logoUrl = '' }) => {
  const questions = Array.isArray(competition.questions) ? competition.questions : [];
  const categoryLabel = CATEGORY_LABELS[competition.category] || 'عامة';
  const maxScore = Number(competition.maxScore) || 100;
  const partsCount = competition.parts || 1;

  const questionsHtml =
    questions.length > 0
      ? questions
          .map(
            (q, idx) => `
          <div class="question-block">
            <div class="question-header">
              <span class="question-num">${idx + 1}</span>
              <div class="question-text">${escapeHtml(q.text)}</div>
            </div>
            ${
              includeAnswers
                ? `<div class="answer-key-box"><strong>الإجابة النموذجية:</strong> ${escapeHtml(q.answer)}</div>`
                : `<div class="answer-lines">
                    <div class="answer-line"></div>
                    <div class="answer-line"></div>
                    <div class="answer-line"></div>
                  </div>`
            }
          </div>
        `
          )
          .join('')
      : `<div class="empty-questions">
          <p>مسابقة تلاوة وتسميع شفوي / تحريري — ${escapeHtml(categoryLabel)} (${partsCount} ${partsCount === 1 ? 'جزء' : 'أجزاء'})</p>
          <div class="oral-grid">
            <div>الحفظ والإتقان: ______ / 50</div>
            <div>أحكام التجويد: ______ / 30</div>
            <div>حسن الأداء والصوت: ______ / 20</div>
          </div>
          <div class="answer-lines" style="margin-top: 16px;">
            <div class="answer-line"></div>
            <div class="answer-line"></div>
            <div class="answer-line"></div>
          </div>
        </div>`;

  return `
    <section class="exam-page">
      <div class="page-frame">
        <header class="exam-header">
          <div class="org-info">
            <div class="org-name">جمعية دعوة الحق — فرع الزرقا</div>
            <div class="center-name">دار الصديق أبي بكر لتحفيظ القرآن الكريم</div>
            <div class="exam-badge">${includeAnswers ? 'نموذج الإجابة للمصحح' : 'ورقة اختبار مسابقة قرآنية'}</div>
          </div>
          ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="شعار الدار" class="exam-logo" />` : ''}
        </header>

        <div class="gold-divider"></div>

        <div class="exam-title-banner">
          <h1>${escapeHtml(competition.title)}</h1>
          <div class="exam-meta">
            <span><strong>التاريخ:</strong> ${escapeHtml(competition.date || '-')}</span>
            <span><strong>الفئة:</strong> ${escapeHtml(categoryLabel)}</span>
            <span><strong>المقرر:</strong> ${partsCount} ${partsCount === 1 ? 'جزء' : 'أجزاء'}</span>
            <span><strong>عدد الأسئلة:</strong> ${questions.length}</span>
          </div>
        </div>

        <div class="student-info-grid">
          <div class="info-cell wide">
            <span class="cell-label">اسم المتسابق:</span>
            <span class="cell-value">${participantName ? escapeHtml(participantName) : '........................................................'}</span>
          </div>
          <div class="info-cell">
            <span class="cell-label">الدرجة:</span>
            <span class="cell-value">........ / ${maxScore}</span>
          </div>
          <div class="info-cell">
            <span class="cell-label">التقدير:</span>
            <span class="cell-value">....................</span>
          </div>
        </div>

        <div class="bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>

        <main class="questions-section">
          ${questionsHtml}
        </main>

        <footer class="exam-footer">
          <div>توقيع المصحح: ..............................</div>
          <div>مع تمنياتنا لجميع المتسابقين بالتوفيق والسداد 🌿</div>
        </footer>
      </div>
    </section>
  `;
};

export const buildExamPaperHtml = (
  competition,
  { includeAnswers = false, perParticipant = false, logoUrl = '' } = {}
) => {
  const participants = Array.isArray(competition.participants) ? competition.participants : [];

  const pagesHtml =
    perParticipant && !includeAnswers && participants.length > 0
      ? participants
          .map((p) =>
            renderSingleExamSheet({
              competition,
              participantName: typeof p === 'object' ? p.name : String(p),
              includeAnswers: false,
              logoUrl,
            })
          )
          .join('')
      : renderSingleExamSheet({
          competition,
          participantName: '',
          includeAnswers,
          logoUrl,
        });

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(competition.title)} — ${includeAnswers ? 'نموذج الإجابة' : 'ورقة الامتحان'}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif;
      color: #162B1D;
      background: #FFFFFF;
      direction: rtl;
    }
    .exam-page {
      page-break-after: always;
      padding: 4mm;
    }
    .exam-page:last-child {
      page-break-after: auto;
    }
    .page-frame {
      border: 2.5px solid #143E20;
      outline: 1.5px solid #C6A147;
      outline-offset: 4px;
      border-radius: 10px;
      padding: 18px 22px;
      background: #FFFDF8;
      min-height: 258mm;
      display: flex;
      flex-direction: column;
    }
    .exam-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .org-info {
      flex: 1;
    }
    .org-name {
      font-size: 14px;
      font-weight: 700;
      color: #9B7B2B;
    }
    .center-name {
      font-size: 20px;
      font-weight: 800;
      color: #143E20;
      margin: 2px 0 6px;
    }
    .exam-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 700;
      background: #143E20;
      color: #FCF9EF;
      border: 1px solid #C6A147;
    }
    .exam-logo {
      width: 78px;
      height: 78px;
      object-fit: contain;
    }
    .gold-divider {
      height: 3px;
      background: linear-gradient(to left, #143E20, #C6A147, #D8B963, #C6A147, #143E20);
      margin: 12px 0;
      border-radius: 3px;
    }
    .exam-title-banner {
      text-align: center;
      background: #F7F4EA;
      border: 1px solid #DFD6B9;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 12px;
    }
    .exam-title-banner h1 {
      margin: 0 0 6px;
      font-size: 20px;
      color: #143E20;
    }
    .exam-meta {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 13px;
      color: #36503E;
    }
    .student-info-grid {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .info-cell {
      border: 1.5px solid #C6A147;
      background: #FFFFFF;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 13.5px;
    }
    .cell-label {
      font-weight: 700;
      color: #143E20;
      margin-left: 6px;
    }
    .bismillah {
      text-align: center;
      font-size: 18px;
      font-weight: 700;
      color: #194825;
      margin: 6px 0 14px;
      letter-spacing: 0.5px;
    }
    .questions-section {
      flex: 1;
    }
    .question-block {
      margin-bottom: 16px;
      page-break-inside: avoid;
      border: 1px solid #E2DCC7;
      border-radius: 8px;
      padding: 10px 14px;
      background: #FFFFFF;
    }
    .question-header {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 8px;
    }
    .question-num {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #143E20;
      color: #FCF9EF;
      border: 1.5px solid #C6A147;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 13px;
      flex-shrink: 0;
    }
    .question-text {
      font-size: 15px;
      font-weight: 700;
      color: #162B1D;
      line-height: 1.6;
    }
    .answer-lines {
      padding: 4px 6px 2px;
    }
    .answer-line {
      height: 26px;
      border-bottom: 1px dashed #B9C4BA;
    }
    .answer-key-box {
      background: #EEF6F0;
      border-right: 4px solid #1C522B;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 14px;
      color: #143E20;
      margin-top: 6px;
    }
    .empty-questions {
      border: 1px dashed #C6A147;
      border-radius: 8px;
      padding: 18px;
      background: #FFFDF7;
    }
    .oral-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-top: 12px;
      font-weight: 700;
      font-size: 13.5px;
      color: #143E20;
    }
    .exam-footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1.5px solid #C6A147;
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: #36503E;
      font-weight: 600;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
};

/**
 * Prints or saves the Arabic RTL exam sheet as PDF using a hidden same-origin iframe
 * (never blocked by popup blockers, preserves crisp native Arabic RTL font shaping).
 */
export const printExamPaperPdf = (competition, options = {}) => {
  const html = buildExamPaperHtml(competition, options);

  const existing = document.getElementById('quran-exam-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'quran-exam-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const frameDoc = iframe.contentWindow?.document;
  if (!frameDoc) {
    iframe.remove();
    return false;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (error) {
      console.error('Print error:', error);
    }
  };

  // Wait briefly for the logo image inside the iframe to finish loading before printing
  const imgs = frameDoc.images;
  if (imgs && imgs.length > 0 && !imgs[0].complete) {
    imgs[0].onload = () => setTimeout(triggerPrint, 120);
    imgs[0].onerror = () => setTimeout(triggerPrint, 120);
  } else {
    setTimeout(triggerPrint, 180);
  }

  return true;
};
