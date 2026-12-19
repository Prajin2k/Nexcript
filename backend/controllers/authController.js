import { register, login } from "../services/accounts.js";
export async function registerUser(req, res) {
  try {
    const user = await register(req.body);
    if (!user)
      return res
        .status(400)
        .json({ message: "An account with this email already exists." });
    return res
      .status(201)
      .json({ message: "User registered successfully", user });
  } catch {
    return res
      .status(503)
      .json({ message: "Registration unavailable. Please retry." });
  }
}
export async function loginUser(req, res) {
  try {
    const session = await login(req.body);
    if (!session)
      return res.status(401).json({ message: "Invalid email or password." });
    return res.json({ message: "Login successful", ...session });
  } catch {
    return res
      .status(503)
      .json({ message: "Login unavailable. Please retry." });
  }
}
