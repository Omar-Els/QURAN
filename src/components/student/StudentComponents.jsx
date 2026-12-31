import React from 'react';
import { Row, Col, Card, Table, Badge, Button } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  LineChart, Line, BarChart, Bar, ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { FadeInUp } from '../animations/AnimationUtils';

// Student Sessions Component
export const StudentSessions = ({ sessions, onAddSession }) => {
  return (
    <FadeInUp>
      <Card className="shadow">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="d-flex align-items-center"
            >
              <motion.i
                className="bi bi-journal-text me-2 text-primary"
                animate={{ rotate: [0, 10, -10, 10, 0] }}
                transition={{ duration: 2, repeat: Infinity, repeatType: "loop" }}
              ></motion.i>
              <span>سجل الجلسات</span>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                variant="primary"
                size="sm"
                onClick={onAddSession}
                className="d-flex align-items-center"
              >
                <i className="bi bi-plus-circle me-1"></i>
                إضافة جلسة جديدة
              </Button>
            </motion.div>
          </div>
          <motion.p
            className="text-muted mb-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.8 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            يعرض الجدول التالي سجل جلسات الطالب مع تفاصيل كل جلسة والتقييم والملاحظات
          </motion.p>
          <div className="sessions-table" style={{ maxHeight: '500px', overflowY: 'auto' }}>
            <Table responsive hover>
              <thead className="bg-body-tertiary">
                <motion.tr
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                >
                  <th className="text-primary fw-bold border-start">
                    <div className="d-flex align-items-center">
                      <i className="bi bi-calendar-date me-2"></i>
                      التاريخ
                    </div>
                  </th>
                  <th className="text-info fw-bold border-start">
                    <div className="d-flex align-items-center">
                      <i className="bi bi-clock me-2"></i>
                      المدة
                    </div>
                  </th>
                  <th className="text-success fw-bold border-start">
                    <div className="d-flex align-items-center">
                      <i className="bi bi-book me-2"></i>
                      الآيات
                    </div>
                  </th>
                  <th className="fw-bold border-start" style={{ color: '#fd7e14' }}>
                    <div className="d-flex align-items-center">
                      <i className="bi bi-star-fill me-2" style={{ color: '#fd7e14' }}></i>
                      التقييم
                    </div>
                  </th>
                  <th className="text-body fw-bold border-start">
                    <div className="d-flex align-items-center">
                      <i className="bi bi-check-circle me-2"></i>
                      الحالة
                    </div>
                  </th>
                  <th className="text-secondary fw-bold">
                    <div className="d-flex align-items-center">
                      <i className="bi bi-chat-square-text me-2"></i>
                      ملاحظات
                    </div>
                  </th>
                </motion.tr>
              </thead>
              <tbody>
                {sessions.length > 0 ? (
                  sessions.map((session, index) => (
                    <motion.tr
                      key={session.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05, duration: 0.3 }}
                      whileHover={{
                        backgroundColor: "rgba(76, 175, 80, 0.1)",
                        scale: 1.01,
                        transition: { duration: 0.2 }
                      }}
                      className="border-bottom"
                    >
                      <td className="text-primary fw-bold">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          <i className="bi bi-calendar-date me-1 small"></i>
                          {new Date(session.date).toLocaleDateString()}
                          {session.isWeekly && (
                            <Badge bg="info" className="ms-2" pill>
                              <i className="bi bi-calendar-week me-1"></i>
                              أسبوعية
                            </Badge>
                          )}
                        </motion.div>
                      </td>
                      <td className="text-info fw-bold">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          <i className="bi bi-clock-fill me-1 small"></i>
                          {session.duration} <span className="text-muted small">دقيقة</span>
                        </motion.div>
                      </td>
                      <td className="text-success fw-bold">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          <i className="bi bi-book-half me-1 small"></i>
                          {session.verses} <span className="text-muted small">آية</span>
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="d-flex">
                            {[...Array(5)].map((_, i) => (
                              <motion.i
                                key={i}
                                className={`bi bi-star${i < session.rating ? '-fill' : ''}`}
                                style={{ color: '#fd7e14' }}
                                initial={{ opacity: 0, scale: 0 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.1 * i + 0.3, duration: 0.3 }}
                              ></motion.i>
                            ))}
                          </div>
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Badge
                            bg={session.status === 'completed' ? 'success' : 'primary'}
                            className="fw-bold"
                            style={{ fontSize: '0.85rem', padding: '0.35em 0.65em' }}
                          >
                            <i className={`bi bi-${session.status === 'completed' ? 'check-circle' : 'calendar-event'} me-1`}></i>
                            {session.status === 'completed' ? 'مكتملة' : 'قادمة'}
                          </Badge>
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          {session.notes ? (
                            <div className="d-flex align-items-start">
                              <i className="bi bi-chat-square-text-fill me-2 text-primary mt-1"></i>
                              <span className="text-body fw-bold" style={{ fontSize: '0.95rem' }}>
                                {session.notes}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted fw-medium">-</span>
                          )}
                        </motion.div>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <motion.tr
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <td colSpan="6" className="text-center py-5">
                      <motion.div
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                      >
                        <motion.i
                          className="bi bi-calendar-x fs-1 text-primary"
                          animate={{
                            rotate: [0, -10, 10, -10, 0],
                            scale: [1, 1.1, 1]
                          }}
                          transition={{
                            duration: 3,
                            repeat: Infinity,
                            repeatType: "reverse"
                          }}
                        ></motion.i>
                      </motion.div>
                      <motion.p
                        className="mt-3 text-body fw-bold"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.4 }}
                      >
                        لا توجد جلسات مسجلة
                      </motion.p>
                      <motion.p
                        className="text-muted"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.8 }}
                        transition={{ duration: 0.5, delay: 0.6 }}
                      >
                        يمكنك إضافة جلسات جديدة من صفحة المواعيد
                      </motion.p>
                    </td>
                  </motion.tr>
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>
    </FadeInUp>
  );
};

// Student Progress Component
export const StudentProgress = ({ progressData, surahData: initialSurahData, student, onUpdateProgress }) => {
  // استخدام state لبيانات السور لتمكين التعديل
  const [surahData, setSurahData] = React.useState(initialSurahData);

  // حساب إجمالي الآيات المحفوظة والمتبقية
  const totalMemorized = surahData.reduce((sum, surah) => sum + surah.memorized, 0);
  const totalRemaining = surahData.reduce((sum, surah) => sum + surah.remaining, 0);
  const totalVerses = totalMemorized + totalRemaining;
  const overallPercentage = Math.round((totalMemorized / totalVerses) * 100) || 0;

  // تحديث نسبة التقدم في بيانات الطالب فقط عند تسجيل آيات محفوظة في جدول السور
  React.useEffect(() => {
    if (student && totalMemorized > 0 && student.progress !== overallPercentage) {
      onUpdateProgress(overallPercentage);
    }
  }, [overallPercentage, totalMemorized, student, onUpdateProgress]);

  // تحديث بيانات السور عند تغيير عدد الآيات المحفوظة وحفظها في Firestore
  const handleMemorizedChange = (index, value) => {
    const newValue = parseInt(value, 10) || 0;
    const updatedSurahData = [...surahData];
    const surah = updatedSurahData[index];
    const surahTotalVerses = surah.memorized + surah.remaining;

    updatedSurahData[index] = {
      ...surah,
      memorized: newValue,
      remaining: Math.max(0, surahTotalVerses - newValue),
      percentage: surahTotalVerses > 0 ? Math.round((newValue / surahTotalVerses) * 100) : 0
    };

    setSurahData(updatedSurahData);

    import('../../services/firestoreService').then(({ saveStudentDetails }) => {
      saveStudentDetails(student.id, { surahData: updatedSurahData }).catch((err) =>
        console.error('Error saving surah progress to Firestore:', err)
      );
    });
  };

  return (
    <Row className="g-4">
      <Col lg={12}>
        <FadeInUp delay={0.1}>
          <Card className="shadow">
            <Card.Body>
              <Card.Title className="border-bottom pb-3 mb-3">
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="d-flex align-items-center"
                >
                  <motion.i
                    className="bi bi-pie-chart-fill me-2 text-primary"
                    animate={{ rotate: [0, 10, -10, 10, 0] }}
                    transition={{ duration: 2, repeat: Infinity, repeatType: "loop" }}
                  ></motion.i>
                  <span>ملخص تقدم الحفظ</span>
                </motion.div>
              </Card.Title>

              <Row className="g-4 mb-4">
                <Col md={4}>
                  <motion.div
                    className="text-center p-3 rounded shadow-sm border"
                    whileHover={{
                      boxShadow: "0 0 15px rgba(76, 175, 80, 0.3)",
                      scale: 1.02,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <motion.div
                      className="mb-2 text-success"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.1 }}
                    >
                      <i className="bi bi-check-circle-fill fs-1"></i>
                    </motion.div>
                    <h3 className="text-success fw-bold">{totalMemorized}</h3>
                    <p className="text-body fw-medium mb-0">آية محفوظة</p>
                  </motion.div>
                </Col>

                <Col md={4}>
                  <motion.div
                    className="text-center p-3 rounded shadow-sm border"
                    whileHover={{
                      boxShadow: "0 0 15px rgba(255, 152, 0, 0.3)",
                      scale: 1.02,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <motion.div
                      className="mb-2"
                      style={{ color: "#ff9800" }}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <i className="bi bi-hourglass-split fs-1"></i>
                    </motion.div>
                    <h3 className="fw-bold" style={{ color: "#ff9800" }}>{totalRemaining}</h3>
                    <p className="text-body fw-medium mb-0">آية متبقية</p>
                  </motion.div>
                </Col>

                <Col md={4}>
                  <motion.div
                    className="text-center p-3 rounded shadow-sm border"
                    whileHover={{
                      boxShadow: "0 0 15px rgba(33, 150, 243, 0.3)",
                      scale: 1.02,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <motion.div
                      className="mb-2 text-primary"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    >
                      <i className="bi bi-percent fs-1"></i>
                    </motion.div>
                    <h3 className="text-primary fw-bold">{overallPercentage}%</h3>
                    <p className="text-body fw-medium mb-0">نسبة الإنجاز</p>
                  </motion.div>
                </Col>
              </Row>

              <div className="progress mb-3" style={{ height: '25px' }}>
                <motion.div
                  className="progress-bar bg-success"
                  role="progressbar"
                  initial={{ width: 0 }}
                  animate={{ width: `${overallPercentage}%` }}
                  transition={{ duration: 1, delay: 0.5, ease: "easeOut" }}
                  aria-valuenow={overallPercentage}
                  aria-valuemin="0"
                  aria-valuemax="100"
                  style={{ fontSize: '14px', fontWeight: 'bold' }}
                >
                  {overallPercentage}%
                </motion.div>
              </div>

              <p className="text-muted text-center">
                تم حفظ <span className="text-success fw-bold">{totalMemorized}</span> آية من أصل <span className="text-primary fw-bold">{totalVerses}</span> آية
              </p>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>

      <Col lg={6}>
        <FadeInUp delay={0.2}>
          <Card className="shadow h-100">
            <Card.Body>
              <Card.Title className="border-bottom pb-3 mb-3">تقدم الحفظ عبر الزمن</Card.Title>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart
                  data={progressData}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="progress"
                    name="نسبة الحفظ (%)"
                    stroke="#4caf50"
                    activeDot={{ r: 8 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>

      <Col lg={6}>
        <FadeInUp delay={0.2}>
          <Card className="shadow h-100">
            <Card.Body>
              <Card.Title className="border-bottom pb-3 mb-3">الحفظ حسب السورة</Card.Title>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={surahData}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="memorized" name="محفوظ" fill="#4caf50" />
                  <Bar dataKey="remaining" name="متبقي" fill="#ff9800" />
                </BarChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>

      <Col lg={12}>
        <FadeInUp delay={0.3}>
          <Card className="shadow">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
                <Card.Title className="mb-0">
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="d-flex align-items-center"
                  >
                    <motion.i
                      className="bi bi-book me-2 text-primary"
                      animate={{ rotate: [0, 10, -10, 10, 0] }}
                      transition={{ duration: 2, repeat: Infinity, repeatType: "loop" }}
                    ></motion.i>
                    <span>تفاصيل الحفظ حسب السورة</span>
                  </motion.div>
                </Card.Title>
                <span className="badge bg-success-subtle text-success">
                  <i className="bi bi-info-circle me-1"></i>
                  يتم الحفظ تلقائيًا عند التعديل
                </span>
              </div>
              <motion.p
                className="text-muted mb-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.8 }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                يوضح الجدول التالي تفاصيل حفظ الطالب لكل سورة، مع عدد الآيات المحفوظة والمتبقية ونسبة الإنجاز
              </motion.p>
              <Table responsive hover className="border">
                <thead className="bg-body-tertiary">
                  <motion.tr
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                  >
                    <th className="text-primary fw-bold border-start">
                      <div className="d-flex align-items-center">
                        <i className="bi bi-book-half me-2"></i>
                        السورة
                      </div>
                    </th>
                    <th className="text-success fw-bold border-start">
                      <div className="d-flex align-items-center">
                        <i className="bi bi-check-circle me-2"></i>
                        الآيات المحفوظة
                      </div>
                    </th>
                    <th className="fw-bold border-start" style={{ color: '#fd7e14' }}>
                      <div className="d-flex align-items-center">
                        <i className="bi bi-hourglass-split me-2" style={{ color: '#fd7e14' }}></i>
                        الآيات المتبقية
                      </div>
                    </th>
                    <th className="text-body fw-bold border-start">
                      <div className="d-flex align-items-center">
                        <i className="bi bi-percent me-2"></i>
                        نسبة الحفظ
                      </div>
                    </th>
                    <th className="text-info fw-bold">
                      <div className="d-flex align-items-center">
                        <i className="bi bi-graph-up me-2"></i>
                        التقدم
                      </div>
                    </th>
                  </motion.tr>
                </thead>
                <tbody>
                  {surahData.map((surah, index) => (
                    <motion.tr
                      key={index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05, duration: 0.3 }}
                      whileHover={{
                        backgroundColor: "rgba(76, 175, 80, 0.1)",
                        scale: 1.01,
                        transition: { duration: 0.2 }
                      }}
                      className="border-bottom"
                    >
                      <td className="text-primary fw-bold">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                        >
                          {surah.name}
                        </motion.div>
                      </td>
                      <td className="text-success fw-bold">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                          className="d-flex align-items-center"
                        >
                          <i className="bi bi-check-circle-fill me-1 small"></i>
                          <input
                            type="number"
                            className="form-control form-control-sm me-1"
                            style={{ width: '60px' }}
                            value={surah.memorized}
                            min="0"
                            max={surah.memorized + surah.remaining}
                            onChange={(e) => handleMemorizedChange(index, e.target.value)}
                          />
                          <span className="text-muted small">آية</span>
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                          className={`fw-bold ${surah.remaining > 50 ? 'text-danger' : surah.remaining > 20 ? 'text-orange' : 'text-success'}`}
                          style={{ color: surah.remaining > 50 ? '#dc3545' : surah.remaining > 20 ? '#fd7e14' : '#198754' }}
                        >
                          <i className={`bi bi-${surah.remaining > 50 ? 'exclamation-triangle-fill' : surah.remaining > 20 ? 'hourglass-split' : 'check-all'} me-1 small`}></i>
                          {surah.remaining} <span className="text-muted small">آية</span>
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          transition={{ duration: 0.2 }}
                          className={`fw-bold ${surah.percentage > 75 ? 'text-success' : surah.percentage > 40 ? 'text-info' : 'text-orange'}`}
                          style={{ color: surah.percentage > 75 ? '#198754' : surah.percentage > 40 ? '#0dcaf0' : '#fd7e14' }}
                        >
                          <i className={`bi bi-${surah.percentage > 75 ? 'award-fill' : surah.percentage > 40 ? 'graph-up-arrow' : 'bar-chart-fill'} me-1 small`}></i>
                          {surah.percentage}%
                        </motion.div>
                      </td>
                      <td>
                        <motion.div
                          className="progress"
                          style={{ height: '12px' }}
                          whileHover={{ height: '15px' }}
                          transition={{ duration: 0.2 }}
                        >
                          <motion.div
                            className={`progress-bar ${surah.percentage > 75 ? 'bg-success' : surah.percentage > 40 ? 'bg-info' : ''}`}
                            style={{
                              backgroundColor: surah.percentage > 75 ? '#198754' : surah.percentage > 40 ? '#0dcaf0' : '#fd7e14'
                            }}
                            role="progressbar"
                            initial={{ width: 0 }}
                            animate={{ width: `${surah.percentage}%` }}
                            transition={{
                              duration: 1,
                              delay: index * 0.1 + 0.3,
                              ease: "easeOut"
                            }}
                            aria-valuenow={surah.percentage}
                            aria-valuemin="0"
                            aria-valuemax="100"
                            whileHover={{
                              boxShadow: "0 0 10px rgba(76, 175, 80, 0.7)",
                            }}
                          ></motion.div>
                        </motion.div>
                        <div className="d-flex justify-content-end">
                          <small className={`mt-1 ${surah.percentage > 75 ? 'text-success' : surah.percentage > 40 ? 'text-info' : 'text-orange'} fw-bold`}
                            style={{ color: surah.percentage > 75 ? '#198754' : surah.percentage > 40 ? '#0dcaf0' : '#fd7e14' }}>
                            {surah.percentage}%
                          </small>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>
    </Row>
  );
};

// Student Notes Component
export const StudentNotes = ({ notes }) => {
  return (
    <FadeInUp>
      <Card className="shadow">
        <Card.Body>
          <Card.Title className="border-bottom pb-3 mb-3">ملاحظات المعلم</Card.Title>
          {notes.length > 0 ? (
            <div className="notes-timeline">
              {notes.map((note, index) => (
                <motion.div
                  key={index}
                  className="note-item mb-4 position-relative"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.3 }}
                >
                  <div className="note-date mb-2 fw-bold">
                    <i className="bi bi-calendar-event me-2"></i>
                    {note.date}
                  </div>
                  <div className="note-content p-3 border rounded bg-body-tertiary text-body fw-medium">
                    {note.note}
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-5">
              <i className="bi bi-journal-text fs-1 text-muted"></i>
              <p className="mt-3">لا توجد ملاحظات مسجلة</p>
            </div>
          )}
        </Card.Body>
      </Card>
    </FadeInUp>
  );
};
