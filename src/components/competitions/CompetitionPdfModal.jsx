import { useState } from 'react';
import { Modal, Button, Alert, ButtonGroup, Badge } from 'react-bootstrap';
import siteLogo from '../../assets/logo.png';
import {
  CATEGORY_LABELS,
  printExamPaperPdf,
  buildExamPaperHtml,
} from '../../utils/competitionExport';

const CompetitionPdfModal = ({
  show,
  onHide,
  competition,
  justCreated = false,
  onOpenResults,
}) => {
  const [exportMode, setExportMode] = useState('blank'); // 'blank' | 'perStudent' | 'answerKey'

  if (!competition) return null;

  const questions = Array.isArray(competition.questions) ? competition.questions : [];
  const participants = Array.isArray(competition.participants) ? competition.participants : [];
  const categoryLabel = CATEGORY_LABELS[competition.category] || 'عامة';
  const maxScore = Number(competition.maxScore) || 100;

  const getAbsoluteLogoUrl = () => {
    try {
      return new URL(siteLogo, window.location.href).href;
    } catch {
      return siteLogo;
    }
  };

  const handlePrintPdf = () => {
    printExamPaperPdf(competition, {
      includeAnswers: exportMode === 'answerKey',
      perParticipant: exportMode === 'perStudent',
      logoUrl: getAbsoluteLogoUrl(),
    });
  };

  const handleOpenPrintableTab = () => {
    const html = buildExamPaperHtml(competition, {
      includeAnswers: exportMode === 'answerKey',
      perParticipant: exportMode === 'perStudent',
      logoUrl: getAbsoluteLogoUrl(),
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2">
          <i className="bi bi-file-earmark-pdf-fill text-danger"></i>
          <span>تصدير ورقة الامتحان PDF — {competition.title}</span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {justCreated && (
          <Alert variant="success" className="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i className="bi bi-check-circle-fill me-2"></i>
              <strong>تم إنشاء المسابقة بنجاح!</strong> يمكنك الآن تصدير ورقة الامتحان بصيغة PDF لطباعتها وتوزيعها على المتسابقين، وبعد التصحيح قم برصد الدرجات وإرسالها على الواتساب.
            </div>
          </Alert>
        )}

        {/* Export Mode Selector */}
        <div className="mb-3">
          <div className="fw-semibold small text-muted mb-2">اختر صيغة التصدير والطباعة:</div>
          <ButtonGroup className="w-100 flex-wrap">
            <Button
              variant={exportMode === 'blank' ? 'primary' : 'outline-primary'}
              onClick={() => setExportMode('blank')}
            >
              <i className="bi bi-file-earmark-text me-1"></i>
              ورقة امتحان فارغة (للطباعة)
            </Button>
            <Button
              variant={exportMode === 'perStudent' ? 'primary' : 'outline-primary'}
              onClick={() => setExportMode('perStudent')}
              disabled={participants.length === 0}
            >
              <i className="bi bi-people me-1"></i>
              ورقة باسم كل متسابق ({participants.length})
            </Button>
            <Button
              variant={exportMode === 'answerKey' ? 'success' : 'outline-success'}
              onClick={() => setExportMode('answerKey')}
            >
              <i className="bi bi-check2-square me-1"></i>
              نموذج الإجابة للمصحح
            </Button>
          </ButtonGroup>
        </div>

        {/* Live Exam Sheet Preview */}
        <div
          className="p-3 rounded border shadow-sm"
          style={{
            backgroundColor: '#FFFDF8',
            color: '#162B1D',
            borderColor: '#C6A147',
            maxHeight: '420px',
            overflowY: 'auto',
          }}
        >
          <div className="d-flex justify-content-between align-items-center pb-2 mb-3" style={{ borderBottom: '2px solid #C6A147' }}>
            <div>
              <div className="small fw-bold" style={{ color: '#9B7B2B' }}>
                جمعية دعوة الحق — فرع الزرقا
              </div>
              <div className="fs-5 fw-bold" style={{ color: '#143E20' }}>
                دار الصديق أبي بكر لتحفيظ القرآن الكريم
              </div>
              <Badge bg="success" className="mt-1">
                {exportMode === 'answerKey'
                  ? 'نموذج الإجابة للمصحح'
                  : exportMode === 'perStudent'
                    ? `نسخ مخصصة بأسماء المتسابقين (${participants.length} صفحة)`
                    : 'ورقة اختبار مسابقة قرآنية'}
              </Badge>
            </div>
            <img
              src={siteLogo}
              alt="شعار دار الصديق أبي بكر"
              style={{ width: '64px', height: '64px', objectFit: 'contain' }}
            />
          </div>

          <div
            className="text-center p-2 rounded mb-3"
            style={{ backgroundColor: '#F7F4EA', border: '1px solid #DFD6B9' }}
          >
            <h5 className="fw-bold mb-1" style={{ color: '#143E20' }}>
              {competition.title}
            </h5>
            <div className="d-flex justify-content-center flex-wrap gap-3 small" style={{ color: '#36503E' }}>
              <span>التاريخ: {competition.date || '-'}</span>
              <span>الفئة: {categoryLabel}</span>
              <span>المقرر: {competition.parts || 1} {(competition.parts || 1) === 1 ? 'جزء' : 'أجزاء'}</span>
              <span>الأسئلة: {questions.length}</span>
            </div>
          </div>

          <div className="row g-2 mb-3 small">
            <div className="col-md-6">
              <div className="p-2 rounded bg-white" style={{ border: '1px solid #C6A147' }}>
                <strong>اسم المتسابق: </strong>
                {exportMode === 'perStudent' && participants[0]
                  ? `${participants[0].name} (ومثلها لكل متسابق)`
                  : '....................................'}
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="p-2 rounded bg-white" style={{ border: '1px solid #C6A147' }}>
                <strong>الدرجة: </strong> .... / {maxScore}
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="p-2 rounded bg-white" style={{ border: '1px solid #C6A147' }}>
                <strong>التقدير: </strong> ..........
              </div>
            </div>
          </div>

          <div className="text-center fw-bold mb-3" style={{ color: '#194825' }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>

          {questions.length > 0 ? (
            questions.map((q, idx) => (
              <div
                key={q.id || idx}
                className="p-2 mb-2 rounded bg-white"
                style={{ border: '1px solid #E2DCC7' }}
              >
                <div className="d-flex align-items-start gap-2">
                  <span
                    className="badge rounded-pill"
                    style={{ backgroundColor: '#143E20', color: '#FCF9EF' }}
                  >
                    {idx + 1}
                  </span>
                  <div className="fw-semibold">{q.text}</div>
                </div>
                {exportMode === 'answerKey' ? (
                  <div
                    className="mt-2 p-2 rounded small"
                    style={{ backgroundColor: '#EEF6F0', borderRight: '3px solid #1C522B', color: '#143E20' }}
                  >
                    <strong>الإجابة النموذجية:</strong> {q.answer}
                  </div>
                ) : (
                  <div className="mt-2 px-2">
                    <div style={{ borderBottom: '1px dashed #B9C4BA', height: '20px' }}></div>
                    <div style={{ borderBottom: '1px dashed #B9C4BA', height: '20px' }}></div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="p-3 rounded text-center small" style={{ border: '1px dashed #C6A147' }}>
              لا توجد أسئلة تحريرية مضافة — ستُطبع الورقة كاستمارة تقييم تسميع (الحفظ 50 + التجويد 30 + الأداء 20).
            </div>
          )}
        </div>

        <div className="small text-muted mt-2">
          <i className="bi bi-info-circle me-1"></i>
          عند الضغط على <strong>حفظ / طباعة PDF</strong> اختر <strong>Save as PDF / حفظ بتنسيق PDF</strong> من نافذة الطباعة لحفظ الملف أو طباعته مباشرة على ورق A4.
        </div>
      </Modal.Body>

      <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
        <div>
          {typeof onOpenResults === 'function' && (
            <Button
              variant="outline-success"
              onClick={() => {
                onHide();
                onOpenResults(competition);
              }}
            >
              <i className="bi bi-whatsapp me-1"></i>
              رصد النتائج وإرسالها واتساب
            </Button>
          )}
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-secondary" onClick={handleOpenPrintableTab}>
            <i className="bi bi-box-arrow-up-right me-1"></i>
            معاينة في صفحة مستقلة
          </Button>
          <Button variant="primary" onClick={handlePrintPdf}>
            <i className="bi bi-file-earmark-pdf me-1"></i>
            حفظ / طباعة PDF
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default CompetitionPdfModal;
