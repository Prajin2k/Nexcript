import bcrypt from "bcryptjs";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
const profile = ({ _id: id, name, email, role }) => ({ id, name, email, role });
export async function register({ name, email, password }) {
  const normalized = email.toLowerCase();
  if (await User.findOne({ email: normalized })) return null;
  try {
    return profile(
      await User.create({
        name,
        email: normalized,
        password: await bcrypt.hash(password, 10),
        role: "student",
      }),
    );
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}
export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) return null;
  return {
    token: generateToken({ id: user._id, role: user.role }),
    user: profile(user),
  };
}
