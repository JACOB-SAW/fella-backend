const validateFellaTimer = (duration) => {
  const MIN_DURATION = 5; // minutes
  const MAX_DURATION = 720; // 12 hours in minutes

  if (duration === undefined || duration === null) {
    return { valid: true }; // no timer provided
  }

  if (duration < MIN_DURATION) {
    return {
      valid: false,
      message: "Fella Post timer must be at least 5 minutes."
    };
  }

  if (duration > MAX_DURATION) {
    return {
      valid: false,
      message: "Fella Post timer cannot exceed 12 hours."
    };
  }

  return { valid: true };
};

export default validateFellaTimer;
