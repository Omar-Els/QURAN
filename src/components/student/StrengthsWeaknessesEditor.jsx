import React, { useState } from 'react';
import { Card, Form, Button, Row, Col, InputGroup } from 'react-bootstrap';
import { motion, AnimatePresence } from 'framer-motion';
import { FadeInUp, HoverElement } from '../animations/AnimationUtils';

const StrengthsWeaknessesEditor = ({ strengthsWeaknesses, onSave }) => {
  const [strengths, setStrengths] = useState([...strengthsWeaknesses.strengths]);
  const [weaknesses, setWeaknesses] = useState([...strengthsWeaknesses.weaknesses]);
  const [newStrength, setNewStrength] = useState('');
  const [newWeakness, setNewWeakness] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  // Handle adding a new strength
  const handleAddStrength = () => {
    if (newStrength.trim()) {
      setStrengths([...strengths, newStrength.trim()]);
      setNewStrength('');
    }
  };

  // Handle adding a new weakness
  const handleAddWeakness = () => {
    if (newWeakness.trim()) {
      setWeaknesses([...weaknesses, newWeakness.trim()]);
      setNewWeakness('');
    }
  };

  // Handle removing a strength
  const handleRemoveStrength = (index) => {
    const updatedStrengths = [...strengths];
    updatedStrengths.splice(index, 1);
    setStrengths(updatedStrengths);
  };

  // Handle removing a weakness
  const handleRemoveWeakness = (index) => {
    const updatedWeaknesses = [...weaknesses];
    updatedWeaknesses.splice(index, 1);
    setWeaknesses(updatedWeaknesses);
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Save changes
    onSave({
      strengths,
      weaknesses
    });
    
    // Show success message
    setShowSuccess(true);
    
    // Hide success message after 2 seconds
    setTimeout(() => {
      setShowSuccess(false);
    }, 2000);
  };

  return (
    <FadeInUp>
      <Card className="shadow">
        <Card.Body>
          <Card.Title className="border-bottom pb-3 mb-4">تعديل نقاط القوة والضعف</Card.Title>
          
          {showSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="alert alert-success mb-4"
            >
              <i className="bi bi-check-circle me-2"></i>
              تم حفظ التغييرات بنجاح
            </motion.div>
          )}
          
          <Form onSubmit={handleSubmit}>
            <Row className="mb-4">
              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                >
                  <h5 className="text-success mb-3">
                    <i className="bi bi-check-circle me-2"></i>
                    نقاط القوة
                  </h5>
                  
                  <AnimatePresence>
                    {strengths.map((strength, index) => (
                      <motion.div
                        key={`strength-${index}`}
                        className="mb-2 d-flex align-items-center"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <span className="badge bg-success-subtle text-success me-2">
                          <i className="bi bi-plus"></i>
                        </span>
                        <span className="text-dark fw-medium flex-grow-1">{strength}</span>
                        <HoverElement>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            className="ms-2"
                            onClick={() => handleRemoveStrength(index)}
                          >
                            <i className="bi bi-trash"></i>
                          </Button>
                        </HoverElement>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  
                  <InputGroup className="mt-3">
                    <Form.Control
                      type="text"
                      placeholder="أضف نقطة قوة جديدة"
                      value={newStrength}
                      onChange={(e) => setNewStrength(e.target.value)}
                      className="border-primary"
                    />
                    <Button 
                      variant="primary" 
                      onClick={handleAddStrength}
                      disabled={!newStrength.trim()}
                    >
                      <i className="bi bi-plus-lg"></i>
                    </Button>
                  </InputGroup>
                </motion.div>
              </Col>
              
              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                >
                  <h5 className="text-danger mb-3">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    نقاط الضعف
                  </h5>
                  
                  <AnimatePresence>
                    {weaknesses.map((weakness, index) => (
                      <motion.div
                        key={`weakness-${index}`}
                        className="mb-2 d-flex align-items-center"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                      >
                        <span className="badge bg-danger-subtle text-danger me-2">
                          <i className="bi bi-dash"></i>
                        </span>
                        <span className="text-dark fw-medium flex-grow-1">{weakness}</span>
                        <HoverElement>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            className="ms-2"
                            onClick={() => handleRemoveWeakness(index)}
                          >
                            <i className="bi bi-trash"></i>
                          </Button>
                        </HoverElement>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  
                  <InputGroup className="mt-3">
                    <Form.Control
                      type="text"
                      placeholder="أضف نقطة ضعف جديدة"
                      value={newWeakness}
                      onChange={(e) => setNewWeakness(e.target.value)}
                      className="border-primary"
                    />
                    <Button 
                      variant="primary" 
                      onClick={handleAddWeakness}
                      disabled={!newWeakness.trim()}
                    >
                      <i className="bi bi-plus-lg"></i>
                    </Button>
                  </InputGroup>
                </motion.div>
              </Col>
            </Row>
            
            <motion.div
              className="d-flex justify-content-end mt-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.4 }}
            >
              <HoverElement>
                <motion.div whileTap={{ scale: 0.97 }}>
                  <Button variant="primary" type="submit">
                    <motion.i
                      className="bi bi-check-circle me-2"
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    ></motion.i>
                    حفظ التغييرات
                  </Button>
                </motion.div>
              </HoverElement>
            </motion.div>
          </Form>
        </Card.Body>
      </Card>
    </FadeInUp>
  );
};

export default StrengthsWeaknessesEditor;
