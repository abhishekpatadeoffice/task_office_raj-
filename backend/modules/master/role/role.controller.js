import query from "../../../util/db.js";

const ROLE = {
  async createRole(req, res) {
    try {
      const { role_name } = req.body;
      const created_by = req.user?.id || null;

      const { rows: foundRole } = await query(
        `SELECT role_id
         FROM mst_role
         WHERE role_name = $1 AND status = true`,
        [role_name]
      );

      if (foundRole.length) {
        return res.status(400).json({
          status: false,
          message: "Role already exists"
        });
      }

      const { rows } = await query(
        `INSERT INTO mst_role (role_name, created_by)
         VALUES ($1, $2)
         RETURNING role_id, role_name, status, created_by, created_at, updated_by, updated_at`,
        [role_name, created_by]
      );

      return res.status(201).json({
        status: true,
        message: "Role created successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to create role"
      });
    }
  },

  async getRoleList(req, res) {
    try {
      const { search = "", page = 1, limit = 10 } = req.query ;
      const currentPage = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
      const perPage = parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
      const offset = (currentPage - 1) * perPage;
      const searchValue = `%${search.trim()}%`;

      const { rows: countRows } = await query(
        `SELECT COUNT(*)::int AS total
         FROM mst_role
         WHERE status = true AND ($1 = '%%' OR role_name ILIKE $1)`,
        [searchValue]
      );

      const total = countRows[0]?.total || 0;

      const { rows } = await query(
        `SELECT role_id, role_name, status, created_by, created_at, updated_by, updated_at
         FROM mst_role
         WHERE status = true AND ($1 = '%%' OR role_name ILIKE $1)
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [searchValue, perPage, offset]
      );

      return res.status(200).json({
        status: true,
        message: "Role list loaded",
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
        message: "Unable to get role list"
      });
    }
  },

  async getRoleDropdown(req, res) {
    try {
      const { rows } = await query(
        `SELECT role_id AS id, role_name AS name
         FROM mst_role
         WHERE status = true
         ORDER BY role_name ASC`
      );

      return res.status(200).json({
        status: true,
        message: "Role dropdown loaded successfully",
        data: rows
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to get role dropdown"
      });
    }
  },

  async getRoleById(req, res) {
    try {
      const { role_id } = req.params;

      const { rows } = await query(
        `SELECT role_id, role_name, status, created_by, created_at, updated_by, updated_at
         FROM mst_role
         WHERE role_id = $1 AND status = true`,
        [role_id]
      );

      if (!rows.length) {
        return res.status(404).json({
          status: false,
          message: "Role not found"
        });
      }

      return res.status(200).json({
        status: true,
        message: "Role loaded successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to get role"
      });
    }
  },

  async updateRole(req, res) {
    try {
      const { role_id } = req.params;
      const { role_name, status } = req.body;
      const updated_by = req.user?.id || null;

      const { rows: foundRole } = await query(
        `SELECT role_id
         FROM mst_role
         WHERE role_id = $1`,
        [role_id]
      );

      if (!foundRole.length) {
        return res.status(404).json({
          status: false,
          message: "Role not found"
        });
      }

      const { rows: duplicateRole } = await query(
        `SELECT role_id
         FROM mst_role
         WHERE role_name = $1 AND role_id <> $2 AND status = true`,
        [role_name, role_id]
      );

      if (duplicateRole.length) {
        return res.status(400).json({
          status: false,
          message: "Role already exists"
        });
      }

      const { rows } = await query(
        `UPDATE mst_role
         SET role_name = $1, status = $2, updated_by = $3, updated_at = NOW()
         WHERE role_id = $4
         RETURNING role_id, role_name, status, created_by, created_at, updated_by, updated_at`,
        [role_name, status, updated_by, role_id]
      );

      return res.status(200).json({
        status: true,
        message: "Role updated successfully",
        data: rows[0]
      });
    } catch (error) {
      console.error(error);

      return res.status(500).json({
        status: false,
        message: "Unable to update role"
      });
    }
  }
};

export default ROLE;
