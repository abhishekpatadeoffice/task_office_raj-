
import bcrypt from "bcrypt";
import XLSX from "xlsx-js-style";
import * as db from "../../util/db.js";
import * as helper from "../../util/helper.js";
import { sendMail } from "../../util/mailer.js";
import { notifyUserCreated, notifyUserUpdated, notifyPasswordReset, getUserState } from "../notification/notification.service.js";
import { forgotPasswordOtpTemplate } from "../notification/notification.templates.js";
import { resolvePlatform } from "../../util/platform.js";
import { E164_REGEX } from "../../util/phoneValidation.js";

const query = db.query || db.default;
const pool = db.pool;
const generateToken = helper.generateToken || helper.default;
const OTP_EXPIRY_MINUTES = 10;
const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));
const buildForgotPasswordOtpMail = ({ userName, otp }) => forgotPasswordOtpTemplate({ userName, otp, expiryMinutes: OTP_EXPIRY_MINUTES });

const bulkUserFields = ["first_name", "middle_name", "last_name", "email", "phone_number", "whatsapp_number", "employment_type", "title", "joining_date", "current_address", "permanent_address", "address", "role_id", "role_name", "department_id", "department_name", "reporting_to", "skillsets"];
const requiredBulkUserFields = ["first_name", "phone_number"];

const normalizeHeader = (header) => String(header || "").trim().toLowerCase().replace(/\s+/g, "_");
const cleanString = (value) => {
  if (value === undefined || value === null) return null;
  const cleaned = String(value).trim();
  return cleaned === "" ? null : cleaned;
};
const cleanNamePart = (value) => String(value || "").trim().replace(/[^a-zA-Z0-9]/g, "");
const parseInteger = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};
const parseSkillsets = (value) => {
  if (Array.isArray(value)) return [...new Set(value.map(parseInteger).filter(Boolean))];
  if (value === undefined || value === null || value === "") return [];
  return [...new Set(String(value).split(",").map((item) => parseInteger(item.trim())).filter(Boolean))];
};
const cleanMobileNumber = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  const hasCountryCode = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  return hasCountryCode ? `+${digits}` : digits;
};
const formatDateForDb = (year, month, day) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const parseYear = (value) => {
  const year = Number(value);
  if (year < 100) return year <= 49 ? 2000 + year : 1900 + year;
  return year;
};
const normalizeMasterName = (value) => String(value || "").trim().toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const getStringDistance = (left, right) => {
  const leftValue = normalizeMasterName(left);
  const rightValue = normalizeMasterName(right);
  const distances = Array.from({ length: leftValue.length + 1 }, () => Array(rightValue.length + 1).fill(0));
  for (let i = 0; i <= leftValue.length; i++) distances[i][0] = i;
  for (let j = 0; j <= rightValue.length; j++) distances[0][j] = j;
  for (let i = 1; i <= leftValue.length; i++) {
    for (let j = 1; j <= rightValue.length; j++) {
      const cost = leftValue[i - 1] === rightValue[j - 1] ? 0 : 1;
      distances[i][j] = Math.min(distances[i - 1][j] + 1, distances[i][j - 1] + 1, distances[i - 1][j - 1] + cost);
    }
  }
  return distances[leftValue.length][rightValue.length];
};
const resolveMasterIdByName = async (client, tableName, idColumn, nameColumn, name) => {
  const { rows: exactRows } = await client.query(
    `SELECT ${idColumn} AS id, ${nameColumn} AS name
     FROM ${tableName}
     WHERE LOWER(TRIM(${nameColumn}::text)) = LOWER(TRIM($1)) AND status = true`,
    [name]
  );
  if (exactRows.length) return exactRows[0].id;

  const { rows } = await client.query(
    `SELECT ${idColumn} AS id, ${nameColumn} AS name
     FROM ${tableName}
     WHERE status = true`
  );
  const normalizedName = normalizeMasterName(name);
  const normalizedMatch = rows.find((row) => normalizeMasterName(row.name) === normalizedName);
  if (normalizedMatch) return normalizedMatch.id;

  const closestMatch = rows.map((row) => ({ id: row.id, distance: getStringDistance(name, row.name) })).sort((left, right) => left.distance - right.distance)[0];
  return closestMatch && closestMatch.distance <= 3 ? closestMatch.id : null;
};
const excelDateToDbDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return formatDateForDb(value.getFullYear(), value.getMonth() + 1, value.getDate());
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return formatDateForDb(parsed.y, parsed.m, parsed.d);
  }

  const cleanedValue = cleanString(value);
  if (!cleanedValue) return null;
  const monthMap = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const dateWithMonthName = cleanedValue.match(/^(\d{1,2})[-\s/]([A-Za-z]{3,})[-\s/](\d{2,4})$/);
  if (dateWithMonthName) {
    const [, day, monthName, year] = dateWithMonthName;
    const month = monthMap[monthName.slice(0, 3).toLowerCase()];
    if (month) return formatDateForDb(parseYear(year), month, day);
  }
  const numericDate = cleanedValue.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (numericDate) {
    const [, day, month, year] = numericDate;
    return formatDateForDb(parseYear(year), month, day);
  }
  const isoDate = cleanedValue.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoDate) {
    const [, year, month, day] = isoDate;
    return formatDateForDb(year, month, day);
  }
  return cleanedValue;
};
const buildBulkUserCredentials = (firstName, lastName, phoneNumber) => {
  const cleanFirstName = cleanNamePart(firstName);
  const cleanLastName = cleanNamePart(lastName);
  const mobileDigits = String(phoneNumber || "").replace(/\D/g, "");
  const mobile = mobileDigits.slice(-10);
  const userName = `${cleanFirstName}${cleanLastName}${mobile.slice(-2)}`.toLowerCase();
  const passwordFirstName = cleanFirstName ? cleanFirstName.charAt(0).toUpperCase() + cleanFirstName.slice(1).toLowerCase() : "";
  const passwordLastName = cleanLastName.toLowerCase();
  const password = `${passwordFirstName}${passwordLastName}@${mobile.slice(0, 2)}`;
  return { userName, password };
};
const normalizeBulkUserRow = (row) => {
  const normalized = {};
  for (const [header, value] of Object.entries(row)) normalized[normalizeHeader(header)] = value;

  const user = {};
  for (const field of bulkUserFields) user[field] = normalized[field];

  user.first_name = cleanString(user.first_name);
  user.middle_name = cleanString(user.middle_name);
  user.last_name = cleanString(user.last_name);
  user.email = cleanString(user.email);
  user.phone_number = cleanMobileNumber(user.phone_number);
  user.whatsapp_number = cleanMobileNumber(user.whatsapp_number);
  user.employment_type = cleanString(user.employment_type);
  user.title = cleanString(user.title);
  user.joining_date = excelDateToDbDate(user.joining_date);
  user.current_address = cleanString(user.current_address || user.address);
  user.permanent_address = cleanString(user.permanent_address);
  user.role_id = parseInteger(user.role_id);
  user.role_name = cleanString(user.role_name || normalized.role);
  user.department_id = parseInteger(user.department_id);
  user.department_name = cleanString(user.department_name || normalized.department);
  user.reporting_to = parseInteger(user.reporting_to);
  user.skillsets = parseSkillsets(user.skillsets);
  return user;
};
const validateBulkUser = (user) => {
  const missingFields = requiredBulkUserFields.filter((field) => user[field] === null || user[field] === undefined || user[field] === "");
  if (missingFields.length) return `Missing required fields: ${missingFields.join(", ")}`;
  if (!user.role_id && !user.role_name) return "Role name or role id is required";
  if (!user.department_id && !user.department_name) return "Department name or department id is required";
  if (!/^[A-Za-z\s'-]{3,100}$/.test(user.first_name)) return "First name must be 3-100 characters and contain only letters, spaces, apostrophe and hyphen";
  if (user.middle_name && !/^[A-Za-z\s'-]{1,100}$/.test(user.middle_name)) return "Middle name must contain only letters, spaces, apostrophe and hyphen";
  if (user.last_name && !/^[A-Za-z\s'-]{1,100}$/.test(user.last_name)) return "Last name must contain only letters, spaces, apostrophe and hyphen";
  if (user.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) return "Please enter a valid email address";
  if (!E164_REGEX.test(String(user.phone_number || ""))) return "Phone number must include the country code in international format, e.g. +919876543210";
  if (user.whatsapp_number && !E164_REGEX.test(String(user.whatsapp_number))) return "Whatsapp number must include the country code in international format, e.g. +919876543210";
  return null;
};
const resolveBulkUserMasters = async (client, user) => {
  if (!user.role_id && user.role_name) {
    const roleId = await resolveMasterIdByName(client, "mst_role", "role_id", "role_name", user.role_name);
    if (!roleId) return `Role not found: ${user.role_name}`;
    user.role_id = roleId;
  }
  if (!user.department_id && user.department_name) {
    const departmentId = await resolveMasterIdByName(client, "mst_department", "department_id", "department_name", user.department_name);
    if (!departmentId) return `Department not found: ${user.department_name}`;
    user.department_id = departmentId;
  }

  const { rows: roleFound } = await client.query(
    `SELECT 1
     FROM mst_role
     WHERE role_id = $1 AND status = true`,
    [user.role_id]
  );
  if (!roleFound.length) return `Role not found: ${user.role_id}`;

  const { rows: departmentFound } = await client.query(
    `SELECT 1
     FROM mst_department
     WHERE department_id = $1 AND status = true`,
    [user.department_id]
  );
  if (!departmentFound.length) return `Department not found: ${user.department_id}`;

  if (user.reporting_to) {
    const { rows: reportingUserFound } = await client.query(
      `SELECT 1
       FROM user_details
       WHERE id = $1 AND status = true`,
      [user.reporting_to]
    );
    if (!reportingUserFound.length) return `Reporting user not found: ${user.reporting_to}`;
  }

  if (user.skillsets.length) {
    const { rows: skillsetRows } = await client.query(
      `SELECT skillset_id
       FROM mst_skillset
       WHERE skillset_id = ANY($1::bigint[]) AND status = true`,
      [user.skillsets]
    );
    if (skillsetRows.length !== user.skillsets.length) return "One or more skillsets do not exist";
  }

  return null;
};
const insertBulkUser = async (client, user, credentials, createdBy) => {
  const { rows } = await client.query(
    `INSERT INTO user_details (first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING *`,
    [user.first_name, user.middle_name, user.last_name, user.email, user.phone_number, user.whatsapp_number, user.employment_type, credentials.userName, user.title, user.joining_date, user.current_address, user.permanent_address, createdBy]
  );
  const insertedUser = rows[0];

  await client.query(
    `INSERT INTO user_relational (user_id, role_id, department_id, reporting_to, created_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [insertedUser.id, user.role_id, user.department_id, user.reporting_to, createdBy]
  );

  for (const skillsetId of user.skillsets) {
    await client.query(
      `INSERT INTO map_skillset_user (user_id, skillset_id, created_by, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, skillset_id) DO NOTHING`,
      [insertedUser.id, skillsetId, createdBy]
    );
  }

  const hashedPassword = await bcrypt.hash(credentials.password, 10);
  await client.query(
    `INSERT INTO user_password (user_id, password, algorithm)
     VALUES ($1, $2, $3)`,
    [insertedUser.id, hashedPassword, "bcrypt"]
  );

  return insertedUser;
};

const USER = {

  async sendForgotPasswordOtp(req, res) {
    try {
      const { email } = req.body;
      const { rows: userRows } = await query(
        `SELECT id, email, CONCAT_WS(' ', first_name, middle_name, last_name) AS user_name
         FROM user_details
         WHERE email = $1 AND status = true`,
        [email]
      );

      if (!userRows.length) {
        return res.status(404).json({
          status: false,
          message: "User with this email not found"
        });
      }

      const user = userRows[0];
      const otp = generateOtp();
      const otpHash = await bcrypt.hash(otp, 10);

      await query(
        `UPDATE trn_user_password_otp
         SET status = false, updated_at = NOW()
         WHERE user_id = $1 AND is_used = false AND status = true`,
        [user.id]
      );

      await query(
        `INSERT INTO trn_user_password_otp (user_id, email, otp_hash, expires_at)
         VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::interval)`,
        [user.id, user.email, otpHash, OTP_EXPIRY_MINUTES]
      );

      // SECURITY: the OTP is only sent to the user's registered email.
      // It must never be logged or returned in the API response.
      const mailContent = buildForgotPasswordOtpMail({ userName: user.user_name, otp });
      await sendMail({ to: user.email, ...mailContent });

      return res.status(200).json({
        status: true,
        message: "OTP sent successfully to registered email"
      });
    } catch (error) {
      console.error("Send forgot password OTP error:", error);
      return res.status(500).json({
        status: false,
        message: "Unable to send OTP"
      });
    }
  },

  async verifyForgotPasswordOtp(req, res) {
    try {
      const { email, otp } = req.body;
      const { rows } = await query(
        `SELECT po.password_otp_id, po.otp_hash, po.attempt_count
         FROM trn_user_password_otp po
         JOIN user_details ud ON ud.id = po.user_id
         WHERE po.email = $1 AND ud.status = true AND po.status = true AND po.is_used = false AND po.expires_at >= NOW()
         ORDER BY po.created_at DESC
         LIMIT 1`,
        [email]
      );

      if (!rows.length) {
        return res.status(400).json({
          status: false,
          message: "OTP is expired or not found"
        });
      }

      const otpRecord = rows[0];
      const isValidOtp = await bcrypt.compare(String(otp), otpRecord.otp_hash);

      if (!isValidOtp) {
        await query(
          `UPDATE trn_user_password_otp
           SET attempt_count = attempt_count + 1, updated_at = NOW()
           WHERE password_otp_id = $1`,
          [otpRecord.password_otp_id]
        );

        return res.status(400).json({
          status: false,
          message: "Invalid OTP"
        });
      }

      await query(
        `UPDATE trn_user_password_otp
         SET is_verified = true, verified_at = NOW(), updated_at = NOW()
         WHERE password_otp_id = $1`,
        [otpRecord.password_otp_id]
      );

      return res.status(200).json({
        status: true,
        message: "OTP verified successfully"
      });
    } catch (error) {
      console.error("Verify forgot password OTP error:", error);
      return res.status(500).json({
        status: false,
        message: "Unable to verify OTP"
      });
    }
  },

  async resetForgotPassword(req, res) {
    let client;
    try {
      const { email, new_password, confirm_password } = req.body;
      if (new_password !== confirm_password) {
        return res.status(400).json({
          status: false,
          message: "New password and confirm password do not match"
        });
      }

      const { rows } = await query(
        `SELECT po.password_otp_id, po.user_id
         FROM trn_user_password_otp po
         JOIN user_details ud ON ud.id = po.user_id
         WHERE po.email = $1 AND ud.status = true AND po.status = true AND po.is_verified = true AND po.is_used = false AND po.expires_at >= NOW()
         ORDER BY po.verified_at DESC
         LIMIT 1`,
        [email]
      );

      if (!rows.length) {
        return res.status(400).json({
          status: false,
          message: "Please verify OTP before resetting password"
        });
      }

      const otpRecord = rows[0];
      const hashedPassword = await bcrypt.hash(new_password, 10);

      client = await pool.connect();
      await client.query("BEGIN");

      const updatedPassword = await client.query(
        `UPDATE user_password
         SET password = $1, algorithm = $2, updated_at = NOW()
         WHERE user_id = $3`,
        [hashedPassword, "bcrypt", otpRecord.user_id]
      );

      if (!updatedPassword.rowCount) {
        await client.query(
          `INSERT INTO user_password (user_id, password, algorithm)
           VALUES ($1, $2, $3)`,
          [otpRecord.user_id, hashedPassword, "bcrypt"]
        );
      }

      await client.query(
        `UPDATE trn_user_password_otp
         SET is_used = true, used_at = NOW(), status = false, updated_at = NOW()
         WHERE password_otp_id = $1`,
        [otpRecord.password_otp_id]
      );

      await client.query(
        `DELETE FROM users_sessions
         WHERE user_id = $1`,
        [otpRecord.user_id]
      );

      await client.query("COMMIT");

      // Email: 10C Password Reset
      notifyPasswordReset({ userId: otpRecord.user_id });

      return res.status(200).json({
        status: true,
        message: "Password updated successfully"
      });
    } catch (error) {
      try {
        if (client) await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Reset password rollback failed:", rollbackError);
      }
      console.error("Reset forgot password error:", error);
      return res.status(500).json({
        status: false,
        message: "Unable to reset password"
      });
    } finally {
      if (client) client.release();
    }
  },

  async login(req, res) {
    try {
      const { user_name, password } = req.body;
      const userAgent = req.headers["user-agent"] || "unknown";

      const result = await query(
        `SELECT ud.id, ud.email, ud.user_name, ud.status, ur.role_id, rm.role_name, ur.department_id, dm.department_name, up.password
         FROM user_details ud
         LEFT JOIN user_relational ur ON ur.user_id = ud.id
         LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
         LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
         LEFT JOIN user_password up ON up.user_id = ud.id
         WHERE ud.user_name = $1`,
        [user_name]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          status: false,
          message: "Invalid credentials"
        });
      }

      const user = result.rows[0];

      if (!user.status) {
        return res.status(403).json({
          status: false,
          message: "User account is inactive"
        });
      }

      const validPass = await bcrypt.compare(password, user.password);

      if (!validPass) {
        return res.status(401).json({
          status: false,
          message: "Invalid credentials"
        });
      }

      const token = await generateToken({ id: user.id, user_name: user.user_name, role_id: user.role_id });

      await query(
        `INSERT INTO users_sessions (user_id, refresh_token, user_agent, platform)
         VALUES ($1, $2, $3, $4)`,
        [user.id, token, userAgent, resolvePlatform(req)]
      );

      return res.status(200).json({
        status: true,
        message: "Login successful",
        data: { id: user.id, user_name: user.user_name, role_id: user.role_id, role_name: user.role_name, department_id: user.department_id, department_name: user.department_name, token }
      });

    } catch (err) {
      console.error("Login Error:", err);
      return res.status(500).json({
        status: false,
        message: "Unable to login"
      });
    }
  },
  async logout(req, res) {
    try {

      const token = req.authToken;
      const userAgent = req.headers["user-agent"] || "unknown";

      if (!token) {
        return res.status(400).json({
          status: false,
          message: "Token missing"
        });
      }

      const { allDevices } = req.body;

      if (allDevices) {

        await query(
          `DELETE FROM users_sessions
           WHERE user_id = $1`,
          [req.user.id]
        );

      } else {

        await query(
          `DELETE FROM users_sessions
           WHERE refresh_token = $1 AND user_agent = $2`,
          [token, userAgent]
        );

      }

      return res.status(200).json({
        status: true,
        message: "Logged out successfully"
      });

    } catch (err) {
      console.error("Logout Error:", err);

      return res.status(500).json({
        status: false,
        message: "Unable to logout"
      });
    }
  },

  async createUser(req, res) {
    try {
      const { first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, role_id, department_id, reporting_to, password, skillsets } = req.body;

      const created_by = req.user?.id || null;
      const userSkillsets = Array.isArray(skillsets) ? skillsets : [];

      await query("BEGIN");

      const { rows: emailFound } = await query(
        `SELECT 1
         FROM user_details
         WHERE email = $1`,
        [email]
      );

      if (emailFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Email already exists" });
      }

      const { rows: usernameFound } = await query(
        `SELECT 1
         FROM user_details
         WHERE user_name = $1`,
        [user_name]
      );

      if (usernameFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Username already exists" });
      }

      const { rows: roleFound } = await query(
        `SELECT 1
         FROM mst_role
         WHERE role_id = $1 AND status = true`,
        [role_id]
      );

      if (!roleFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Role does not exist" });
      }

      const { rows: departmentFound } = await query(
        `SELECT 1
         FROM mst_department
         WHERE department_id = $1 AND status = true`,
        [department_id]
      );

      if (!departmentFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Department does not exist" });
      }

      if (reporting_to) {
        const { rows: reportingUserFound } = await query(
          `SELECT 1
           FROM user_details
           WHERE id = $1 AND status = true`,
          [reporting_to]
        );

        if (!reportingUserFound.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "Reporting user does not exist" });
        }
      }

      if (userSkillsets.length) {
        const { rows: skillsetRows } = await query(
          `SELECT skillset_id
           FROM mst_skillset
           WHERE skillset_id = ANY($1::bigint[]) AND status = true`,
          [userSkillsets]
        );

        if (skillsetRows.length !== userSkillsets.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "One or more skillsets do not exist" });
        }
      }

      const { rows } = await query(
        `INSERT INTO user_details (first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, created_by]
      );

      const user = rows[0];

      await query(
        `INSERT INTO user_relational (user_id, role_id, department_id, reporting_to, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, role_id, department_id, reporting_to || null, created_by]
      );

      for (const skillset_id of userSkillsets) {
        await query(
          `INSERT INTO map_skillset_user (user_id, skillset_id, created_by, created_at)
           VALUES ($1, $2, $3, NOW())`,
          [user.id, skillset_id, created_by]
        );
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      await query(
        `INSERT INTO user_password (user_id, password, algorithm)
         VALUES ($1, $2, $3)`,
        [user.id, hashedPassword, "bcrypt"]
      );

      await query("COMMIT");

      // Email: 10A New User Account Created (with temporary password)
      notifyUserCreated({ userId: user.id, password });

      return res.status(201).json({
        status: true,
        message: "User created successfully",
        data: { ...user, role_id, department_id, reporting_to: reporting_to || null, skillsets: userSkillsets }
      });

    } catch (error) {
      try {
        await query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Create user rollback failed:", rollbackError);
      }
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Unable to create user"
      });
    }
  },

  async bulkUploadUsers(req, res) {
    const file = req.file || req.files?.excel?.[0] || req.files?.file?.[0];

    if (!file) {
      return res.status(400).json({
        status: false,
        message: "Excel file is required"
      });
    }

    if (!file.buffer) {
      return res.status(400).json({
        status: false,
        message: "Excel file must be uploaded from form-data"
      });
    }

    const client = await pool.connect();

    try {
      const workbook = XLSX.read(file.buffer, { type: "buffer", cellDates: true });
      const sheetName = workbook.SheetNames[0];

      if (!sheetName) {
        return res.status(400).json({
          status: false,
          message: "Excel file does not contain any sheets"
        });
      }

      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });

      if (!rows.length) {
        return res.status(400).json({
          status: false,
          message: "Excel file does not contain user data"
        });
      }

      const created_by = req.user?.id || null;
      const insertedUsers = [];
      const failedRows = [];
      const uploadedEmails = new Set();
      const uploadedUserNames = new Set();

      for (let index = 0; index < rows.length; index++) {
        const rowNumber = index + 2;
        const user = normalizeBulkUserRow(rows[index]);
        const validationError = validateBulkUser(user);

        if (validationError) {
          failedRows.push({ row: rowNumber, message: validationError });
          continue;
        }

        const masterResolveError = await resolveBulkUserMasters(client, user);
        if (masterResolveError) {
          failedRows.push({ row: rowNumber, message: masterResolveError });
          continue;
        }

        const credentials = buildBulkUserCredentials(user.first_name, user.last_name, user.phone_number);
        if (!credentials.userName || !credentials.password) {
          failedRows.push({ row: rowNumber, message: "Unable to generate username or password" });
          continue;
        }

        const emailKey = user.email?.toLowerCase();
        if (emailKey && uploadedEmails.has(emailKey)) {
          failedRows.push({ row: rowNumber, message: "Duplicate email in uploaded Excel" });
          continue;
        }

        if (uploadedUserNames.has(credentials.userName)) {
          failedRows.push({ row: rowNumber, message: "Duplicate generated username in uploaded Excel" });
          continue;
        }

        const { rows: emailFound } = emailKey
          ? await client.query(
            `SELECT 1
             FROM user_details
             WHERE email = $1`,
            [user.email]
          )
          : { rows: [] };

        if (emailFound.length) {
          failedRows.push({ row: rowNumber, message: "Email already exists" });
          continue;
        }

        const { rows: usernameFound } = await client.query(
          `SELECT 1
           FROM user_details
           WHERE user_name = $1`,
          [credentials.userName]
        );

        if (usernameFound.length) {
          failedRows.push({ row: rowNumber, message: "Generated username already exists" });
          continue;
        }

        await client.query("BEGIN");

        try {
          const insertedUser = await insertBulkUser(client, user, credentials, created_by);
          await client.query("COMMIT");

          if (emailKey) uploadedEmails.add(emailKey);
          uploadedUserNames.add(credentials.userName);

          // Email: 10A New User Account Created (with generated password)
          notifyUserCreated({ userId: insertedUser.id, password: credentials.password });

          insertedUsers.push({
            id: insertedUser.id,
            email: insertedUser.email,
            user_name: insertedUser.user_name,
            generated_password: credentials.password
          });
        } catch (error) {
          await client.query("ROLLBACK");
          failedRows.push({
            row: rowNumber,
            message: error.message || "Unable to insert user"
          });
        }
      }

      return res.status(200).json({
        status: true,
        message: "Bulk upload processed",
        data: {
          total_rows: rows.length,
          inserted_count: insertedUsers.length,
          failed_count: failedRows.length,
          inserted_users: insertedUsers,
          failed_rows: failedRows
        }
      });

    } catch (error) {
      console.error("Bulk Upload Users Error:", error);
      return res.status(500).json({
        status: false,
        message: "Something went wrong"
      });
    } finally {
      client.release();
    }
  },

  async downloadUserCredentials(req, res) {
    try {
      const { rows } = await query(
        `SELECT ud.id, ud.user_name, ud.email, ud.first_name, ud.last_name, ud.phone_number, up.password AS password_hash
         FROM user_details ud
         JOIN user_password up ON up.user_id = ud.id
         ORDER BY ud.id`
      );

      const dataRows = [];
      for (const item of rows) {
        // Password isn't stored in reversible form (only bcrypt hash) — recompute the
        // deterministic bulk-generated password and verify it against the stored hash.
        const candidate = buildBulkUserCredentials(item.first_name, item.last_name, item.phone_number).password;
        const isMatch = candidate && item.password_hash ? await bcrypt.compare(candidate, item.password_hash) : false;
        const password = isMatch ? candidate : "Not available (reset required)";

        dataRows.push([item.id, item.user_name || "", item.email || "", password]);
      }

      const headers = ["User ID", "Username", "Email", "Password"];

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
      worksheet["!cols"] = [{ wch: 10 }, { wch: 22 }, { wch: 28 }, { wch: 22 }];
      for (let column = 0; column < headers.length; column++) {
        const cell = worksheet[XLSX.utils.encode_cell({ r: 0, c: column })];
        if (cell) cell.s = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "305496" } }, alignment: { horizontal: "center", vertical: "center" } };
      }

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "User Credentials");
      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx", cellStyles: true });

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename=User_Credentials.xlsx");
      return res.send(buffer);
    } catch (error) {
      console.error("Download user credentials error:", error);
      return res.status(500).json({
        status: false,
        message: "Unable to download user credentials"
      });
    }
  },

  async getAllUsers(req, res) {
    try {
      // const requestData = { ...(req.body || {}), ...(req.query || {}) };
      const { search = "", page = 1, limit = 10 } = req.query;
      console.log(search, page, limit, req.query)
      const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
      const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
      const offset = (currentPage - 1) * perPage;
      const searchText = String(search || "").trim();
      const conditions = ["ud.status = true"];
      const values = [];
      let index = 1;

      if (searchText) {
        conditions.push(`(ud.first_name ILIKE $${index} OR ud.middle_name ILIKE $${index} OR ud.last_name ILIKE $${index} OR ud.email ILIKE $${index} OR ud.phone_number ILIKE $${index} OR ud.user_name ILIKE $${index} OR rm.role_name ILIKE $${index} OR dm.department_name ILIKE $${index})`);
        values.push(`%${searchText}%`);
        index++;
      }

      const whereClause = `WHERE ${conditions.join(" AND ")}`;

      const { rows: countRows } = await query(
        `SELECT COUNT(DISTINCT ud.id)::int AS total
        FROM user_details ud
        LEFT JOIN user_relational ur ON ur.user_id = ud.id
        LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
        LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
        LEFT JOIN user_details manager ON manager.id = ur.reporting_to
        ${whereClause}`,
        values
      );

      const sqlQuery = `
        SELECT ud.id, ud.first_name, ud.middle_name, ud.last_name, ud.email, ud.phone_number, ud.user_name, ud.status, ud.employment_type, ud.whatsapp_number, ud.title, ud.joining_date, ud.current_address, ud.permanent_address, ur.role_id, rm.role_name, ur.department_id, dm.department_name, ur.reporting_to, CONCAT_WS(' ', manager.first_name, manager.middle_name, manager.last_name) AS reporting_manager
        FROM user_details ud
        LEFT JOIN user_relational ur ON ur.user_id = ud.id
        LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
        LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
        LEFT JOIN user_details manager ON manager.id = ur.reporting_to
        ${whereClause}
        ORDER BY ud.id ASC
        LIMIT $${index} OFFSET $${index + 1}`;

      const { rows } = await query(sqlQuery, [...values, perPage, offset]);
      console.log(rows)
      const total = countRows[0]?.total || 0;

      return res.status(200).json({
        status: true,
        message: "Request successful",
        data: rows,
        pagination: {
          total,
          page: currentPage,
          limit: perPage,
          total_pages: Math.ceil(total / perPage),
          has_next_page: currentPage < Math.ceil(total / perPage),
          has_previous_page: currentPage > 1
        }
      });

    } catch (error) {
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Unable to get users"
      });
    }
  },

  async getUserDropdown(req, res) {
    try {
      const { rows } = await query(
        `SELECT ud.id, CONCAT_WS(' ', ud.first_name, ud.middle_name, ud.last_name) AS name,
            ur.department_id, dm.department_name, ur.role_id, rm.role_name, ur.reporting_to
         FROM user_details ud
         LEFT JOIN user_relational ur ON ur.user_id = ud.id AND ur.status = true
         LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
         LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
         WHERE ud.status = true
         ORDER BY name ASC`
      );

      return res.status(200).json({
        status: true,
        message: "User dropdown loaded successfully",
        data: rows
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Unable to get user dropdown"
      });
    }
  },

  async getUserDetailsById(req, res) {
    try {
      const { id } = req.params;

      const sqlQuery = `
        SELECT ud.*, ur.role_id, rm.role_name, ur.department_id, dm.department_name, ur.reporting_to, CONCAT_WS(' ', manager.first_name, manager.middle_name, manager.last_name) AS reporting_manager
        FROM user_details ud
        LEFT JOIN user_relational ur ON ur.user_id = ud.id
        LEFT JOIN mst_role rm ON rm.role_id = ur.role_id
        LEFT JOIN mst_department dm ON dm.department_id = ur.department_id
        LEFT JOIN user_details manager ON manager.id = ur.reporting_to
        WHERE ud.id = $1 AND ud.status = true`;

      const { rows } = await query(sqlQuery, [id]);

      if (!rows.length) {
        return res.status(404).json({
          status: false,
          message: "User not found"
        });
      }

      const { rows: skillsets } = await query(
        `SELECT s.skillset_id, s.skillset_name
         FROM mst_skillset s
         INNER JOIN map_skillset_user msu ON msu.skillset_id = s.skillset_id
         WHERE msu.user_id = $1 AND msu.status = true AND s.status = true
         ORDER BY s.skillset_name ASC`,
        [id]
      );

      return res.status(200).json({
        status: true,
        message: "Request successful",
        data: { ...rows[0], skillsets }
      });

    } catch (error) {
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Unable to get user details"
      });
    }
  },

  async updateUser(req, res) {
    try {
      const { id } = req.params;
      const { first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, role_id, department_id, reporting_to, skillsets } = req.body;

      const updated_by = req.user?.id || null;
      const userSkillsets = Array.isArray(skillsets) ? skillsets : [];
      // Snapshot for email 10B (to list what changed)
      const userBefore = await getUserState(id);

      await query("BEGIN");

      const { rows: currentUser } = await query(
        `SELECT email, user_name
         FROM user_details
         WHERE id = $1 AND status = true`,
        [id]
      );

      if (!currentUser.length) {
        await query("ROLLBACK");
        return res.status(404).json({ message: "User not found" });
      }

      if (currentUser[0].email !== email) {
        const { rows } = await query(
          `SELECT 1
           FROM user_details
           WHERE email = $1 AND id <> $2`,
          [email, id]
        );

        if (rows.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "Email already exists" });
        }
      }

      if (currentUser[0].user_name !== user_name) {
        const { rows } = await query(
          `SELECT 1
           FROM user_details
           WHERE user_name = $1 AND id <> $2`,
          [user_name, id]
        );

        if (rows.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "Username already exists" });
        }
      }

      const { rows: roleFound } = await query(
        `SELECT 1
         FROM mst_role
         WHERE role_id = $1 AND status = true`,
        [role_id]
      );

      if (!roleFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Role does not exist" });
      }

      const { rows: departmentFound } = await query(
        `SELECT 1
         FROM mst_department
         WHERE department_id = $1 AND status = true`,
        [department_id]
      );

      if (!departmentFound.length) {
        await query("ROLLBACK");
        return res.status(400).json({ message: "Department does not exist" });
      }

      if (reporting_to) {
        if (Number(reporting_to) === Number(id)) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "Reporting user cannot be the same user" });
        }

        const { rows: reportingUserFound } = await query(
          `SELECT 1
           FROM user_details
           WHERE id = $1 AND status = true`,
          [reporting_to]
        );

        if (!reportingUserFound.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "Reporting user does not exist" });
        }
      }

      if (userSkillsets.length) {
        const { rows: skillsetRows } = await query(
          `SELECT skillset_id
           FROM mst_skillset
           WHERE skillset_id = ANY($1::bigint[]) AND status = true`,
          [userSkillsets]
        );

        if (skillsetRows.length !== userSkillsets.length) {
          await query("ROLLBACK");
          return res.status(400).json({ message: "One or more skillsets do not exist" });
        }
      }

      const { rows: updatedUser } = await query(
        `UPDATE user_details
         SET first_name = $1, middle_name = $2, last_name = $3, email = $4, phone_number = $5, whatsapp_number = $6, employment_type = $7, user_name = $8, title = $9, joining_date = $10, current_address = $11, permanent_address = $12, updated_by = $13, updated_at = NOW()
         WHERE id = $14
         RETURNING *`,
        [first_name, middle_name, last_name, email, phone_number, whatsapp_number, employment_type, user_name, title, joining_date, current_address, permanent_address, updated_by, id]
      );

      await query(
        `INSERT INTO user_relational (user_id, role_id, department_id, reporting_to, created_by, updated_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5, NOW())
         ON CONFLICT (user_id) DO UPDATE
         SET role_id = EXCLUDED.role_id, department_id = EXCLUDED.department_id, reporting_to = EXCLUDED.reporting_to, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [id, role_id, department_id, reporting_to || null, updated_by]
      );

      await query(
        `DELETE FROM map_skillset_user
         WHERE user_id = $1`,
        [id]
      );

      for (const skillset_id of userSkillsets) {
        await query(
          `INSERT INTO map_skillset_user (user_id, skillset_id, created_by, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, NOW())`,
          [id, skillset_id, updated_by, updated_by]
        );
      }

      await query("COMMIT");

      // Email: 10B User Details Updated
      notifyUserUpdated({ userId: id, before: userBefore, actorId: updated_by });

      return res.status(200).json({
        status: true,
        message: "User updated successfully",
        data: { ...updatedUser[0], role_id, department_id, reporting_to: reporting_to || null, skillsets: userSkillsets }
      });

    } catch (error) {
      try {
        await query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Update user rollback failed:", rollbackError);
      }
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Unable to update user"
      });
    }
  },
};

export default USER;
