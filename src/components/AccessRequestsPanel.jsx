import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Table,
  Button,
  Badge,
  Form,
  Alert,
  Nav,
  Spinner,
} from 'react-bootstrap';
import { getManageableUsers } from '../services/firestoreService';
import { grantUserAccess, revokeUserAccess } from '../services/authService';

const STATUS_BADGE = {
  approved: { bg: 'success', text: undefined, label: 'مفعّل' },
  pending: { bg: 'warning', text: 'dark', label: 'بانتظار التفعيل' },
  rejected: { bg: 'danger', text: undefined, label: 'مرفوض / موقوف' },
  suspended: { bg: 'danger', text: undefined, label: 'موقوف' },
};

const AccessRequestsPanel = ({
  mode = 'admin', // 'admin' | 'teacher'
  currentUser,
  teachers = [],
  onChanged,
}) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [teacherSelections, setTeacherSelections] = useState({});
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const isAdminMode = mode === 'admin';

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getManageableUsers();
      setUsers(list);
    } catch (error) {
      console.error('Error loading access requests:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Scope accounts based on role governance:
  // - Admin manages BOTH Teachers & Students.
  // - Teacher manages ONLY Students (assigned to them or unassigned).
  const scopedUsers = isAdminMode
    ? users
    : users.filter((u) => {
        if (u.role !== 'student') return false;
        const status = u.accessStatus || 'approved';
        if (status === 'pending') {
          return !u.teacherId || String(u.teacherId) === String(currentUser?.id);
        }
        return String(u.teacherId) === String(currentUser?.id) || String(u.approvedBy) === String(currentUser?.id);
      });

  const pendingUsers = scopedUsers.filter((u) => u.accessStatus === 'pending');
  const displayedUsers = activeTab === 'pending' ? pendingUsers : scopedUsers;

  const handleGrant = async (targetUser, targetRole) => {
    setFeedback({ type: '', message: '' });
    setBusyId(targetUser.id);
    try {
      let chosenTeacherId;
      let chosenTeacherName;

      if (targetRole === 'student') {
        if (isAdminMode) {
          const selId =
            teacherSelections[targetUser.id] !== undefined
              ? teacherSelections[targetUser.id]
              : targetUser.teacherId || '';
          const matched = teachers.find((t) => String(t.id) === String(selId));
          chosenTeacherId = matched ? matched.id : '';
          chosenTeacherName = matched ? matched.name : '';
        } else {
          chosenTeacherId = currentUser?.id || '';
          chosenTeacherName = currentUser?.name || '';
        }
      }

      await grantUserAccess(targetUser, {
        role: targetRole,
        teacherId: chosenTeacherId,
        teacherName: chosenTeacherName,
        approver: currentUser,
      });

      const roleAr = targetRole === 'teacher' ? 'محفظ' : 'طالب';
      setFeedback({
        type: 'success',
        message: `تم منح "${targetUser.name}" صلاحية (${roleAr}) وتفعيل حسابه بنجاح.`,
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (error) {
      console.error('Error granting access:', error);
      setFeedback({
        type: 'danger',
        message:
          error?.message === 'TEACHER_STUDENT_ONLY'
            ? 'المحفظ يملك صلاحية تفعيل حسابات الطلاب فقط.'
            : 'تعذر تحديث صلاحية الحساب، يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (targetUser, status = 'rejected') => {
    setFeedback({ type: '', message: '' });
    setBusyId(targetUser.id);
    try {
      await revokeUserAccess(targetUser, { approver: currentUser, status });
      setFeedback({
        type: 'warning',
        message:
          status === 'suspended'
            ? `تم إيقاف صلاحية الدخول للحساب "${targetUser.name}".`
            : `تم رفض طلب الحساب "${targetUser.name}".`,
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (error) {
      console.error('Error revoking access:', error);
      setFeedback({ type: 'danger', message: 'تعذر إيقاف الصلاحية، يرجى المحاولة مرة أخرى.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="dashboard-card shadow border-0 mb-4">
      <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <h5 className="mb-0 fw-bold">
            <i className="bi bi-shield-lock-fill text-gold me-2"></i>
            {isAdminMode
              ? 'إدارة صلاحيات الدخول (المحفظين والطلاب)'
              : 'طلبات ومنح صلاحيات الطلاب'}
          </h5>
          {pendingUsers.length > 0 && (
            <Badge bg="warning" text="dark" pill>
              {pendingUsers.length} بانتظار التفعيل
            </Badge>
          )}
        </div>

        <Nav variant="pills" activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'pending')} className="gap-1">
          <Nav.Item>
            <Nav.Link eventKey="pending" className="py-1 px-3 small">
              طلبات التفعيل ({pendingUsers.length})
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="all" className="py-1 px-3 small">
              {isAdminMode ? `جميع الحسابات (${scopedUsers.length})` : `طلاب تحت صلاحيتي (${scopedUsers.length})`}
            </Nav.Link>
          </Nav.Item>
        </Nav>
      </Card.Header>

      <Card.Body>
        {feedback.message && (
          <Alert
            variant={feedback.type}
            dismissible
            onClose={() => setFeedback({ type: '', message: '' })}
            className="mb-3"
          >
            {feedback.message}
          </Alert>
        )}

        <div className="small text-muted mb-3">
          <i className="bi bi-info-circle me-1"></i>
          {isAdminMode
            ? 'بصفتك مديراً يمكنك منح صلاحية (محفظ) أو (طالب) لأي حساب، أو تغيير صفته أو إيقاف دخوله.'
            : 'بصفتك محفظاً يمكنك تفعيل طلبات الطلاب ليصبحوا طلاباً معتمدين تحت إشرافك وإدارة صلاحية دخولهم.'}
        </div>

        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" variant="success" />
            <span className="ms-2 text-muted small">جاري تحميل طلبات الصلاحيات...</span>
          </div>
        ) : displayedUsers.length === 0 ? (
          <div className="text-center py-4 text-muted">
            <i className="bi bi-check2-circle fs-2 d-block mb-2 text-success"></i>
            {activeTab === 'pending'
              ? 'لا توجد طلبات صلاحيات بانتظار التفعيل حالياً'
              : 'لا توجد حسابات مسجلة في هذه القائمة بعد'}
          </div>
        ) : (
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>الصفة</th>
                <th>الحالة</th>
                {isAdminMode && <th>المحفظ المسؤول (للطالب)</th>}
                <th>مَنح الصلاحية / الإجراء</th>
              </tr>
            </thead>
            <tbody>
              {displayedUsers.map((u) => {
                const status = u.accessStatus || 'approved';
                const statusMeta = STATUS_BADGE[status] || STATUS_BADGE.approved;
                const isBusy = busyId === u.id;
                const currentSelTeacher =
                  teacherSelections[u.id] !== undefined ? teacherSelections[u.id] : u.teacherId || '';

                return (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-bold">{u.name}</div>
                      <small className="text-muted d-block">{u.email}</small>
                      {u.phone && <small className="text-muted">{u.phone}</small>}
                    </td>
                    <td>
                      <Badge bg={u.role === 'teacher' ? 'success' : 'info'}>
                        {u.role === 'teacher' ? 'محفظ' : 'طالب'}
                      </Badge>
                    </td>
                    <td>
                      <Badge bg={statusMeta.bg} text={statusMeta.text}>
                        {statusMeta.label}
                      </Badge>
                      {u.approvedByName && status === 'approved' && (
                        <small className="text-muted d-block mt-1">بواسطة: {u.approvedByName}</small>
                      )}
                    </td>
                    {isAdminMode && (
                      <td style={{ minWidth: '190px' }}>
                        {u.role === 'student' || status === 'pending' ? (
                          <Form.Select
                            size="sm"
                            value={currentSelTeacher}
                            onChange={(e) =>
                              setTeacherSelections((prev) => ({ ...prev, [u.id]: e.target.value }))
                            }
                          >
                            <option value="">-- بدون محفظ --</option>
                            {teachers.map((tr) => (
                              <option key={tr.id} value={tr.id}>
                                {tr.name}
                              </option>
                            ))}
                          </Form.Select>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {isAdminMode ? (
                          <>
                            {status !== 'approved' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={isBusy}
                                  onClick={() => handleGrant(u, 'teacher')}
                                >
                                  <i className="bi bi-person-badge me-1"></i>
                                  منح صلاحية محفظ
                                </Button>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={isBusy}
                                  onClick={() => handleGrant(u, 'student')}
                                >
                                  <i className="bi bi-mortarboard me-1"></i>
                                  منح صلاحية طالب
                                </Button>
                                {status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={isBusy}
                                    onClick={() => handleRevoke(u, 'rejected')}
                                  >
                                    رفض
                                  </Button>
                                )}
                              </>
                            ) : (
                              <>
                                {u.role === 'student' ? (
                                  <Button
                                    size="sm"
                                    variant="outline-success"
                                    disabled={isBusy}
                                    onClick={() => handleGrant(u, 'teacher')}
                                  >
                                    ترقية لمحفظ
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline-primary"
                                    disabled={isBusy}
                                    onClick={() => handleGrant(u, 'student')}
                                  >
                                    تحويل لطالب
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  disabled={isBusy}
                                  onClick={() => handleRevoke(u, 'suspended')}
                                >
                                  إيقاف
                                </Button>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            {status !== 'approved' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={isBusy}
                                  onClick={() => handleGrant(u, 'student')}
                                >
                                  <i className="bi bi-check-circle me-1"></i>
                                  منح صلاحية طالب
                                </Button>
                                {status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={isBusy}
                                    onClick={() => handleRevoke(u, 'rejected')}
                                  >
                                    رفض
                                  </Button>
                                )}
                              </>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline-danger"
                                disabled={isBusy}
                                onClick={() => handleRevoke(u, 'suspended')}
                              >
                                إيقاف الدخول
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  );
};

export default AccessRequestsPanel;
