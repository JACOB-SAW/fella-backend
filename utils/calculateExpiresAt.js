const calculateExpiresAt = (duration) => {
  const MAX_DURATION = 720; // 12 hours in minutes

  // Safety clamp — even if validation fails somewhere
  const safeDuration = Math.min(duration, MAX_DURATION);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + safeDuration * 60000);

  return expiresAt;
};

export default calculateExpiresAt;
