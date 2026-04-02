import { User, IUser } from "@/models/users/users.model";
import { Errors } from "@/shared/errors/AppError";
import bcrypt from "bcryptjs";

export async function createUser(data: Partial<IUser>, userId: string) {
  const existing = await User.findOne({ email: data.email });
  if (existing) throw Errors.conflict(`User with email '${data.email}' already exists`);

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(data.password!, salt);

  const user = await User.create({
    ...data,
    password: hashedPassword,
    isActive: true, // Default to true
    createdBy: userId,
    updatedBy: userId,
  });

  const userObj = user.toObject();
  const { password, ...safeUser } = userObj;
  return safeUser;
}

export async function updateUser(id: string, data: Partial<IUser>, userId: string) {
  const user = await User.findById(id);
  if (!user) throw Errors.notFound("User not found");

  if (data.email && data.email !== user.email) {
    const existing = await User.findOne({ email: data.email });
    if (existing) throw Errors.conflict(`User with email '${data.email}' already exists`);
  }

  // Password update should be handled separately via resetPassword usually,
  // but if passed here (which schema allows?), we should hash it.
  // However, updateUserSchema currently omits password.

  Object.assign(user, data);
  user.updatedBy = userId as any;
  await user.save();

  const userObj = user.toObject();
  const { password, ...safeUser } = userObj;
  return safeUser;
}

export async function deactivateUser(id: string, userId: string) {
  const user = await User.findById(id);
  if (!user) throw Errors.notFound("User not found");

  user.isActive = false;
  user.updatedBy = userId as any;
  await user.save();

  const userObj = user.toObject();
  const { password, ...safeUser } = userObj;
  return safeUser;
}

export async function resetPassword(id: string, newPassword: string, userId: string) {
  const user = await User.findById(id);
  if (!user) throw Errors.notFound("User not found");

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  user.updatedBy = userId as any;
  await user.save();

  return { message: "Password reset successfully" };
}

export async function listUsers(activeOnly = false) {
  const query = activeOnly ? { isActive: true } : {};
  return User.find(query).select("-password").sort({ fullName: 1 }).lean();
}

export async function getUserById(id: string) {
  const user = await User.findById(id).select("-password").lean();
  if (!user) throw Errors.notFound("User not found");
  return user;
}
