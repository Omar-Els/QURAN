import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Modal,
  Button,
  Table,
  Form,
  Badge,
  Alert,
  Row,
  Col,
  InputGroup,
} from 'react-bootstrap';
import {
  saveCompetition,
  saveStudent,
  saveNotification,
} from '../../services/firestoreService';
import {
  getGradeInfo,
  getRankLabel,
  formatWhatsAppPhone,
  buildWhatsAppResultMessage,
  buildWhatsAppUrl,
} from '../../utils/competitionExport';
import { pickPhoneFromContacts } from '../../utils/mobileHelpers';

const CompetitionResultsModal = ({
  show,
  onHide,
  competition,
  students = [],
  onSaved,
}) => {
  const [maxScore, setMaxScore] = useState(100);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [copiedId, setCopiedId] = useState(null);
  const [previewStudentId, setPreviewStudentId] = useState(null);

  const dirtyRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const savedBadgeTimerRef = useRef(null);

  const competitionId = competition?.id ?? null;

  useEffect(() => {
    if (!show || !competition) return;
    dirtyRef.current = false;
    setAutoSaveStatus('idle');
    clearTimeout(autoSaveTimerRef.current);
    clearTimeout(savedBadgeTimerRef.current);
    setFeedback({ type: '', message: '' });
    setCopiedId(null);
    setPreviewStudentId(null);

    const resolvedMax = Number(competition.maxScore) || 100;
    setMaxScore(resolvedMax);

    const participants = Array.isArray(competition.participants) ? competition.participants : [];
    const existingResults = Array.isArray(competition.results) ? competition.results : [];

    const initialRows = participants.map((participant) => {
      const pid = String(typeof participant === 'object' ? participant.id : participant);
      const freshStudent = students.find((s) => String(s.id) === pid);
      const saved = existingResults.find((r) => String(r.studentId) === pid);

      return {
        studentId: pid,
        studentName: freshStudent?.name || (typeof participant === 'object' ? participant.name : 'متسابق'),
        phone: saved?.phone || freshStudent?.phone || (typeof participant === 'object' ? participant.phone || '' : ''),
        rawScore: saved && saved.rawScore !== undefined ? String(saved.rawScore) : saved && saved.score !== undefined ? String(saved.score) : '',
        notes: saved?.notes || '',
        whatsappSentAt: saved?.whatsappSentAt || null,
      };
    });

    setRows(initialRows);
    // Re-initialize only when the modal opens or switches to another competition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, competitionId]);

  useEffect(() => {
    return () => {
      clearTimeout(autoSaveTimerRef.current);
      clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  // Compute live percentages, grades, and rankings
  const computedRows = useMemo(() => {
    const safeMax = Math.max(1, Number(maxScore) || 100);

    const enriched = rows.map((row) => {
      const hasScore = row.rawScore !== '' && !Number.isNaN(Number(row.rawScore));
      const numScore = hasScore ? Math.min(safeMax, Math.max(0, Number(row.rawScore))) : null;
      const percentage = numScore !== null ? Math.round((numScore / safeMax) * 100) : null;
      const gradeInfo = percentage !== null ? getGradeInfo(percentage) : null;

      return {
        ...row,
        hasScore,
        numScore,
        percentage,
        gradeInfo,
      };
    });

    // Assign standard competition ranks (ties share same rank)
    const scoredSorted = [...enriched]
      .filter((r) => r.hasScore)
      .sort((a, b) => b.numScore - a.numScore);

    const rankMap = new Map();
    scoredSorted.forEach((item, idx) => {
      if (idx > 0 && scoredSorted[idx - 1].numScore === item.numScore) {
        rankMap.set(item.studentId, rankMap.get(scoredSorted[idx - 1].studentId));
      } else {
        rankMap.set(item.studentId, idx + 1);
      }
    });

    return enriched.map((item) => ({
      ...item,
      rank: rankMap.get(item.studentId) || null,
    }));
  }, [rows, maxScore]);

  const buildPersistableResults = useCallback((targetRows = computedRows) => {
    const safeMax = Math.max(1, Number(maxScore) || 100);
    return targetRows
      .filter((r) => r.hasScore)
      .sort((a, b) => (a.rank || 999) - (b.rank || 999))
      .map((r) => ({
        studentId: r.studentId,
        studentName: r.studentName,
        phone: r.phone || '',
        rawScore: r.numScore,
        maxScore: safeMax,
        score: r.percentage, // Keep `score` as 0-100 percentage for backward compatibility with ProgressBar
        percentage: r.percentage,
        grade: r.gradeInfo?.label || '',
        rank: r.rank,
        notes: r.notes || '',
        whatsappSentAt: r.whatsappSentAt || null,
      }));
  }, [computedRows, maxScore]);

  const persistResults = useCallback(async ({ silent = false } = {}) => {
    if (!competition) return;
    if (!silent) {
      setFeedback({ type: '', message: '' });
    }
    const safeMax = Math.max(1, Number(maxScore) || 100);
    const resultsPayload = buildPersistableResults();

    const phoneUpdates = rows
      .map((r) => {
        const st = students.find((s) => String(s.id) === r.studentId);
        if (st && r.phone && r.phone.trim() !== (st.phone || '').trim()) {
          return { student: st, phone: r.phone.trim() };
        }
        return null;
      })
      .filter(Boolean);

    if (resultsPayload.length === 0) {
      if (!silent) {
        setFeedback({ type: 'warning', message: 'يرجى إدخال درجة متسابق واحد على الأقل قبل الحفظ.' });
        return;
      }
      if (phoneUpdates.length === 0 && safeMax === (Number(competition.maxScore) || 100)) {
        dirtyRef.current = false;
        return;
      }
    }

    dirtyRef.current = false;
    setSaving(true);
    setAutoSaveStatus('saving');
    try {
      const now = new Date().toISOString();
      const updatedCompetition = {
        ...competition,
        maxScore: safeMax,
        results: resultsPayload,
        updatedAt: now,
      };

      const writes = [saveCompetition(updatedCompetition)];

      phoneUpdates.forEach(({ student: st, phone }) => {
        writes.push(saveStudent({ ...st, phone, updatedAt: now }));
      });

      resultsPayload.forEach((res) => {
        writes.push(
          saveNotification({
            id: `comp-res-${competition.id}-${res.studentId}`,
            title: `نتيجة مسابقة: ${competition.title}`,
            message: `حصل الطالب ${res.studentName} على ${res.rawScore} / ${res.maxScore} (${res.percentage}%) — التقدير: ${res.grade} (${getRankLabel(res.rank)}).`,
            type: 'competition_result',
            studentId: res.studentId,
            read: false,
            date: now,
          })
        );
      });

      await Promise.all(writes);

      if (typeof onSaved === 'function') {
        onSaved(updatedCompetition);
      }

      setAutoSaveStatus('saved');
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => {
        setAutoSaveStatus('idle');
      }, 2500);

      if (!silent) {
        setFeedback({
          type: 'success',
          message: `تم حفظ نتائج ${resultsPayload.length} متسابق بنجاح! يمكنك الآن إرسال إشعار النتيجة لكل متسابق عبر الواتساب.`,
        });
      }
    } catch (error) {
      console.error('Error saving competition results:', error);
      dirtyRef.current = true;
      setAutoSaveStatus('error');
      if (!silent) {
        setFeedback({ type: 'danger', message: 'حدث خطأ أثناء حفظ النتائج في قاعدة البيانات.' });
      }
    } finally {
      setSaving(false);
    }
  }, [competition, maxScore, rows, students, buildPersistableResults, onSaved]);

  useEffect(() => {
    if (!show || !competition || !dirtyRef.current) return undefined;
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      if (dirtyRef.current) {
        persistResults({ silent: true });
      }
    }, 850);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [rows, maxScore, show, competition, persistResults]);

  if (!competition) return null;

  const handleRowChange = (studentId, field, value) => {
    dirtyRef.current = true;
    setAutoSaveStatus('idle');
    setRows((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, [field]: value } : row))
    );
  };

  const handlePickContactForRow = async (studentId) => {
    setFeedback({ type: '', message: '' });
    const result = await pickPhoneFromContacts();
    if (result.cancelled) return;
    if (result.phone) {
      handleRowChange(studentId, 'phone', result.phone);
      setFeedback({
        type: 'success',
        message: `تم استيراد رقم الواتساب (${result.phone}) من جهات اتصال الموبايل.`,
      });
    } else if (result.message) {
      setFeedback({
        type: result.supported ? 'warning' : 'info',
        message: result.message,
      });
    }
  };

  const handleSaveResults = async () => {
    clearTimeout(autoSaveTimerRef.current);
    await persistResults({ silent: false });
  };

  const handleSendWhatsApp = async (row) => {
    setFeedback({ type: '', message: '' });

    if (!row.hasScore) {
      setFeedback({ type: 'warning', message: `يرجى إدخال درجة المتسابق "${row.studentName}" أولاً.` });
      return;
    }

    const formattedPhone = formatWhatsAppPhone(row.phone);
    if (!formattedPhone) {
      setFeedback({
        type: 'warning',
        message: `يرجى إدخال رقم واتساب صالح للمتسابق "${row.studentName}" أولاً.`,
      });
      return;
    }

    const safeMax = Math.max(1, Number(maxScore) || 100);
    const resultObj = {
      score: row.numScore,
      maxScore: safeMax,
      percentage: row.percentage,
      grade: row.gradeInfo?.label || '',
      rank: row.rank,
      notes: row.notes,
    };

    const url = buildWhatsAppUrl({
      phone: row.phone,
      competition,
      participantName: row.studentName,
      result: resultObj,
    });

    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    // Mark as notified in local state & persist into Firestore
    const now = new Date().toISOString();
    const nextRows = rows.map((r) =>
      r.studentId === row.studentId ? { ...r, whatsappSentAt: now } : r
    );
    setRows(nextRows);

    try {
      const nextComputed = computedRows.map((r) =>
        r.studentId === row.studentId ? { ...r, whatsappSentAt: now } : r
      );
      const updatedCompetition = {
        ...competition,
        maxScore: safeMax,
        results: buildPersistableResults(nextComputed),
        updatedAt: now,
      };
      await saveCompetition(updatedCompetition);
      if (typeof onSaved === 'function') {
        onSaved(updatedCompetition);
      }
    } catch (error) {
      console.error('Error recording WhatsApp send status:', error);
    }
  };

  const handleCopyMessage = async (row) => {
    if (!row.hasScore) {
      setFeedback({ type: 'warning', message: `يرجى إدخال درجة المتسابق "${row.studentName}" أولاً.` });
      return;
    }
    const safeMax = Math.max(1, Number(maxScore) || 100);
    const msg = buildWhatsAppResultMessage({
      competition,
      participantName: row.studentName,
      result: {
        score: row.numScore,
        maxScore: safeMax,
        percentage: row.percentage,
        grade: row.gradeInfo?.label || '',
        rank: row.rank,
        notes: row.notes,
      },
    });
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(row.studentId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setPreviewStudentId(row.studentId);
    }
  };

  const previewRow = computedRows.find((r) => r.studentId === previewStudentId) || null;
  const gradedCount = computedRows.filter((r) => r.hasScore).length;
  const sentCount = computedRows.filter((r) => !!r.whatsappSentAt).length;

  return (
    <Modal show={show} onHide={onHide} size="xl" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2 flex-wrap">
          <i className="bi bi-clipboard2-check-fill text-success"></i>
          <span>رصد النتائج وإشعارات الواتساب — {competition.title}</span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {feedback.message && (
          <Alert
            variant={feedback.type}
            dismissible
            onClose={() => setFeedback({ type: '', message: '' })}
          >
            {feedback.message}
          </Alert>
        )}

        <Row className="g-3 align-items-end mb-3 p-3 rounded border bg-body-tertiary">
          <Col md={4}>
            <Form.Group>
              <Form.Label className="fw-bold small mb-1">الدرجة النهائية للمسابقة</Form.Label>
              <InputGroup size="sm">
                <Form.Control
                  type="number"
                  min={1}
                  max={1000}
                  value={maxScore}
                  onChange={(e) => {
                    dirtyRef.current = true;
                    setAutoSaveStatus('idle');
                    setMaxScore(e.target.value);
                  }}
                />
                <InputGroup.Text>درجة</InputGroup.Text>
              </InputGroup>
            </Form.Group>
          </Col>
          <Col md={8} className="d-flex flex-wrap gap-2 justify-content-md-end">
            <Badge bg="primary" className="px-3 py-2">
              المتسابقون: {computedRows.length}
            </Badge>
            <Badge bg="success" className="px-3 py-2">
              تم رصد درجاتهم: {gradedCount}
            </Badge>
            <Badge bg="warning" text="dark" className="px-3 py-2">
              <i className="bi bi-whatsapp me-1"></i>
              أُرسل لهم واتساب: {sentCount}
            </Badge>
          </Col>
        </Row>

        {computedRows.length === 0 ? (
          <Alert variant="info" className="text-center mb-0">
            لا يوجد متسابقون مسجلون في هذه المسابقة حالياً. قم بتعديل المسابقة لإضافة المتسابقين.
          </Alert>
        ) : (
          <div className="table-responsive">
            <Table hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>المتسابق</th>
                  <th style={{ minWidth: '175px' }}>رقم الواتساب</th>
                  <th style={{ minWidth: '130px' }}>الدرجة (من {maxScore || 100})</th>
                  <th className="text-center">النسبة والتقدير</th>
                  <th className="text-center">الترتيب</th>
                  <th style={{ minWidth: '170px' }}>ملاحظات المصحح</th>
                  <th className="text-center" style={{ minWidth: '190px' }}>إشعار الواتساب</th>
                </tr>
              </thead>
              <tbody>
                {computedRows.map((row) => {
                  const hasValidPhone = !!formatWhatsAppPhone(row.phone);
                  return (
                    <tr key={row.studentId}>
                      <td>
                        <div className="fw-bold">{row.studentName}</div>
                        {row.whatsappSentAt && (
                          <Badge bg="success" className="mt-1">
                            <i className="bi bi-check2-all me-1"></i>
                            تم إرسال الواتساب
                          </Badge>
                        )}
                      </td>
                      <td>
                        <InputGroup size="sm">
                          <Form.Control
                            type="tel"
                            inputMode="tel"
                            dir="ltr"
                            placeholder="01xxxxxxxxx"
                            value={row.phone}
                            onChange={(e) => handleRowChange(row.studentId, 'phone', e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline-success"
                            onClick={() => handlePickContactForRow(row.studentId)}
                            title="اختيار الرقم من جهات اتصال الموبايل"
                          >
                            <i className="bi bi-person-lines-fill"></i>
                          </Button>
                        </InputGroup>
                        {row.phone && hasValidPhone && (
                          <small className="text-muted d-block mt-1" dir="ltr">
                            +{formatWhatsAppPhone(row.phone)}
                          </small>
                        )}
                      </td>
                      <td>
                        <Form.Control
                          size="sm"
                          type="number"
                          min={0}
                          max={Number(maxScore) || 100}
                          step="0.5"
                          placeholder="أدخل الدرجة"
                          value={row.rawScore}
                          onChange={(e) => handleRowChange(row.studentId, 'rawScore', e.target.value)}
                        />
                      </td>
                      <td className="text-center">
                        {row.hasScore ? (
                          <div>
                            <div className="fw-bold">{row.percentage}%</div>
                            <Badge bg={row.gradeInfo.bg} text={row.gradeInfo.text}>
                              {row.gradeInfo.label}
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-muted small">لم يُرصد</span>
                        )}
                      </td>
                      <td className="text-center">
                        {row.rank ? (
                          <Badge bg={row.rank <= 3 ? 'warning' : 'secondary'} text={row.rank <= 3 ? 'dark' : undefined}>
                            {getRankLabel(row.rank)}
                          </Badge>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td>
                        <Form.Control
                          size="sm"
                          type="text"
                          placeholder="ممتاز في التجويد..."
                          value={row.notes}
                          onChange={(e) => handleRowChange(row.studentId, 'notes', e.target.value)}
                        />
                      </td>
                      <td className="text-center">
                        <div className="d-flex justify-content-center gap-1 flex-wrap">
                          <Button
                            size="sm"
                            variant="success"
                            disabled={!row.hasScore || !hasValidPhone}
                            onClick={() => handleSendWhatsApp(row)}
                            title={
                              !row.hasScore
                                ? 'أدخل الدرجة أولاً'
                                : !hasValidPhone
                                  ? 'أدخل رقم واتساب الطالب'
                                  : 'فتح واتساب لإرسال إشعار النتيجة'
                            }
                          >
                            <i className="bi bi-whatsapp me-1"></i>
                            إرسال واتساب
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            disabled={!row.hasScore}
                            onClick={() =>
                              setPreviewStudentId(
                                previewStudentId === row.studentId ? null : row.studentId
                              )
                            }
                            title="معاينة نص رسالة الواتساب"
                          >
                            <i className="bi bi-eye"></i>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-primary"
                            disabled={!row.hasScore}
                            onClick={() => handleCopyMessage(row)}
                            title="نسخ رسالة النتيجة"
                          >
                            <i className={`bi ${copiedId === row.studentId ? 'bi-check-lg' : 'bi-clipboard'}`}></i>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}

        {/* Live WhatsApp Message Preview */}
        {previewRow && previewRow.hasScore && (
          <div className="mt-3 p-3 rounded border bg-body-tertiary">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <strong className="small text-success">
                <i className="bi bi-whatsapp me-1"></i>
                معاينة رسالة الواتساب للمتسابق: {previewRow.studentName}
              </strong>
              <Button size="sm" variant="link" className="p-0" onClick={() => setPreviewStudentId(null)}>
                إخفاء
              </Button>
            </div>
            <pre
              className="mb-0 p-2 rounded bg-body small"
              style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.7 }}
            >
              {buildWhatsAppResultMessage({
                competition,
                participantName: previewRow.studentName,
                result: {
                  score: previewRow.numScore,
                  maxScore: Math.max(1, Number(maxScore) || 100),
                  percentage: previewRow.percentage,
                  grade: previewRow.gradeInfo?.label || '',
                  rank: previewRow.rank,
                  notes: previewRow.notes,
                },
              })}
            </pre>
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
        <div className="small text-muted d-flex align-items-center gap-3 flex-wrap">
          <span>
            <i className="bi bi-info-circle me-1"></i>
            الأرقام المصرية (مثل <code>010xxxxxxxx</code>) تُنسَّق تلقائياً بكود الدولة <code>+20</code>.
          </span>
          {autoSaveStatus === 'saving' && (
            <span className="text-primary fw-medium">
              <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
              جاري الحفظ التلقائي...
            </span>
          )}
          {autoSaveStatus === 'saved' && (
            <span className="text-success fw-medium">
              <i className="bi bi-check2-circle me-1"></i>
              تم الحفظ تلقائياً
            </span>
          )}
          {autoSaveStatus === 'error' && (
            <span className="text-danger fw-medium">
              <i className="bi bi-exclamation-circle me-1"></i>
              تعذر الحفظ التلقائي
            </span>
          )}
        </div>
        <div className="d-flex gap-2">
          <Button variant="secondary" onClick={onHide}>
            إغلاق
          </Button>
          <Button variant="primary" onClick={handleSaveResults} disabled={saving}>
            <i className="bi bi-check-circle me-1"></i>
            {saving ? 'جاري الحفظ...' : 'حفظ الآن'}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default CompetitionResultsModal;
