const { DataTypes } = require("sequelize")
const sequelize = require("../config/database")

const RefreshToken = sequelize.define(
  "RefreshToken",
  {
    token_hash: {
      type: DataTypes.STRING(64),
      primaryKey: true,
      allowNull: false,
    },
    family_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    revoked_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "refresh_tokens",
    timestamps: false,
    indexes: [
      { name: "refresh_tokens_family_id_idx", fields: ["family_id"] },
      { name: "refresh_tokens_user_id_idx", fields: ["user_id"] },
      { name: "refresh_tokens_expires_at_idx", fields: ["expires_at"] },
    ],
  },
)

module.exports = RefreshToken
