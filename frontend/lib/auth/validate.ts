export function validateEmail(email: string) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

export function validatePassword(password: string) {

  if (password.length < 6)
    return { valid: false, message: "At least 6 characters" };

  if (!/\d/.test(password))
    return { valid: false, message: "Must include a number" };

  if (!/[A-Z]/.test(password))
    return { valid: false, message: "Must include an uppercase letter" };

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password))
    return { valid: false, message: "Must include a special character" };

  return { valid: true };
}


export function validateName(name: string) {
  return name.length >= 2 && name.length <= 50;
}