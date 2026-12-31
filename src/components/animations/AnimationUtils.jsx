import { motion } from 'framer-motion';

// تأثيرات الظهور
export const fadeInVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.3,
      ease: "easeOut"
    }
  }
};

export const fadeInUpVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.3,
      ease: "easeOut"
    }
  }
};

export const fadeInDownVariants = {
  hidden: { opacity: 0, y: -30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.3,
      ease: "easeOut"
    }
  }
};

export const fadeInLeftVariants = {
  hidden: { opacity: 0, x: -50 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.3,
      ease: "easeOut"
    }
  }
};

export const fadeInRightVariants = {
  hidden: { opacity: 0, x: 50 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.3,
      ease: "easeOut"
    }
  }
};

// تأثيرات التعويم
export const floatingAnimation = {
  y: [0, -10, 0],
  transition: {
    duration: 2,
    repeat: Infinity,
    repeatType: "reverse",
    ease: "easeInOut"
  }
};

// تأثيرات التوهج
export const glowAnimation = {
  boxShadow: [
    "0 0 6px rgba(198, 161, 71, 0.28)",
    "0 0 14px rgba(198, 161, 71, 0.52)",
    "0 0 6px rgba(198, 161, 71, 0.28)"
  ],
  transition: {
    duration: 1.8,
    repeat: Infinity,
    repeatType: "reverse"
  }
};

// تأثيرات التدرج اللوني المتحرك
export const gradientTextStyle = {
  backgroundImage: "linear-gradient(45deg, #143E20, #C6A147, #1C522B)",
  backgroundSize: "200% auto",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  backgroundClip: "text",
  textFillColor: "transparent"
};

export const gradientTextAnimation = {
  backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
  transition: {
    duration: 3,
    repeat: Infinity,
    repeatType: "reverse"
  }
};

// تأثيرات التكبير والتصغير
export const pulseAnimation = {
  scale: [1, 1.03, 1],
  transition: {
    duration: 1.5,
    repeat: Infinity,
    repeatType: "reverse"
  }
};

// تأثيرات التحويم
export const hoverAnimation = {
  scale: 1.03,
  transition: { duration: 0.2 }
};

export const tapAnimation = {
  scale: 0.97
};

// مكونات الرسوم المتحركة المشتركة
export const FadeIn = ({ children, delay = 0, ...props }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={fadeInVariants}
    transition={{ delay }}
    {...props}
  >
    {children}
  </motion.div>
);

export const FadeInUp = ({ children, delay = 0, ...props }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={fadeInUpVariants}
    transition={{ delay }}
    {...props}
  >
    {children}
  </motion.div>
);

export const FadeInDown = ({ children, delay = 0, ...props }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={fadeInDownVariants}
    transition={{ delay }}
    {...props}
  >
    {children}
  </motion.div>
);

export const FadeInLeft = ({ children, delay = 0, ...props }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={fadeInLeftVariants}
    transition={{ delay }}
    {...props}
  >
    {children}
  </motion.div>
);

export const FadeInRight = ({ children, delay = 0, ...props }) => (
  <motion.div
    initial="hidden"
    animate="visible"
    variants={fadeInRightVariants}
    transition={{ delay }}
    {...props}
  >
    {children}
  </motion.div>
);

export const FloatingElement = ({ children, ...props }) => (
  <motion.div
    animate={floatingAnimation}
    {...props}
  >
    {children}
  </motion.div>
);

export const GlowingElement = ({ children, ...props }) => (
  <motion.div
    animate={glowAnimation}
    {...props}
  >
    {children}
  </motion.div>
);

export const GradientText = ({ children, element = "h1", className = "", ...props }) => {
  const Element = motion[element];
  return (
    <Element
      className={className}
      initial={{ backgroundPosition: "0% 50%" }}
      animate={gradientTextAnimation}
      style={gradientTextStyle}
      {...props}
    >
      {children}
    </Element>
  );
};

export const PulsingElement = ({ children, ...props }) => (
  <motion.div
    animate={pulseAnimation}
    {...props}
  >
    {children}
  </motion.div>
);

export const HoverElement = ({ children, ...props }) => (
  <motion.div
    whileHover={hoverAnimation}
    whileTap={tapAnimation}
    {...props}
  >
    {children}
  </motion.div>
);

// تأثيرات الجزيئات
export const ParticleEffect = ({ count = 5, color = "rgba(76, 175, 80, 0.5)", ...props }) => (
  <motion.div
    className="particles-container"
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      zIndex: 0,
      pointerEvents: 'none',
      ...props.style
    }}
    {...props}
  >
    {[...Array(count)].map((_, index) => (
      <motion.div
        key={index}
        style={{
          position: 'absolute',
          width: Math.random() * 10 + 5,
          height: Math.random() * 10 + 5,
          borderRadius: '50%',
          backgroundColor: color,
          top: `${Math.random() * 100}%`,
          left: `${Math.random() * 100}%`
        }}
        animate={{
          y: [0, -100],
          x: [0, Math.random() * 50 - 25],
          opacity: [0, 1, 0],
          scale: [0, 1, 0]
        }}
        transition={{
          duration: Math.random() * 3 + 2,
          repeat: Infinity,
          delay: Math.random() * 5
        }}
      />
    ))}
  </motion.div>
);

// تأثير الضوء المشع
export const RadialGlowEffect = ({ color = "rgba(76, 175, 80, 0.3)", ...props }) => (
  <motion.div
    className="radial-glow-effect"
    initial={{ opacity: 0 }}
    animate={{
      opacity: [0.2, 0.5, 0.2],
      scale: [1, 1.1, 1],
      transition: {
        duration: 3,
        repeat: Infinity,
        repeatType: "reverse"
      }
    }}
    style={{
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: '80%',
      height: '80%',
      background: `radial-gradient(circle, ${color} 0%, rgba(76, 175, 80, 0) 70%)`,
      borderRadius: '50%',
      zIndex: 1,
      pointerEvents: 'none',
      ...props.style
    }}
    {...props}
  />
);

export default {
  FadeIn,
  FadeInUp,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FloatingElement,
  GlowingElement,
  GradientText,
  PulsingElement,
  HoverElement,
  ParticleEffect,
  RadialGlowEffect
};
