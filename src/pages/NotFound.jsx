import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Button } from 'react-bootstrap';
import { motion } from 'framer-motion';

const NotFound = () => {
  const { t } = useTranslation();

  return (
    <Container className="py-5 text-center">
      <Row className="justify-content-center">
        <Col md={8} lg={6}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="display-1 fw-bold">404</h1>
            <h2 className="mb-4">الصفحة غير موجودة</h2>
            <p className="lead mb-5">
              عذراً، الصفحة التي تبحث عنها غير موجودة أو تم نقلها أو حذفها.
            </p>
            <Button as={Link} to="/" variant="primary" size="lg">
              {t('nav.home')}
            </Button>
          </motion.div>
        </Col>
      </Row>
    </Container>
  );
};

export default NotFound;
