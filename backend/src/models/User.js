const { DataTypes } = require("sequelize");
const bcrypt = require("bcryptjs");
const { sequelize } = require("../config/postgres");

const User = sequelize.define(
  "User",
  {
    id: {
      type:         DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey:   true,
    },
    username: {
      type:      DataTypes.STRING(32),
      allowNull: false,
      unique:    true,
      validate:  { len: [3, 32] },
    },
    email: {
      type:      DataTypes.STRING(255),
      allowNull: false,
      unique:    true,
      validate:  { isEmail: true },
    },
    passwordHash: {
      type:      DataTypes.STRING,
      allowNull: false,
      field:     "password_hash",
    },
    winCount: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "win_count",
    },
    lossCount: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "loss_count",
    },
    drawCount: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "draw_count",
    },
  },
  {
    tableName:   "users",
    timestamps:  true,
    underscored: true,
    // Default scope hides password from all normal queries
    defaultScope: {
      attributes: { exclude: ["passwordHash"] },
    },
  }
);

// ── Hooks ─────────────────────────────────────────────
User.addHook("beforeCreate", async (user) => {
  user.passwordHash = await bcrypt.hash(user.passwordHash, 12);
});

User.addHook("beforeUpdate", async (user) => {
  if (user.changed("passwordHash")) {
    user.passwordHash = await bcrypt.hash(user.passwordHash, 12);
  }
});

// ── Instance method ───────────────────────────────────
// FIX: use User.unscoped() so defaultScope exclusion is bypassed
User.prototype.validatePassword = async function (plain) {
  const full = await User.unscoped().findByPk(this.id);
  if (!full) return false;
  return bcrypt.compare(plain, full.passwordHash);
};

module.exports = User;
