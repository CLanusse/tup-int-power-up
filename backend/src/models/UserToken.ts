import { DataTypes, Model, Optional, Sequelize } from 'sequelize';

export const USER_TOKEN_TYPES = ['verificacion', 'recuperacion'] as const;
export type UserTokenType = (typeof USER_TOKEN_TYPES)[number];

export interface UserTokenAttributes {
  id: number;
  userId: number;
  tipo: UserTokenType;
  /** SHA-256 del código o del token: el valor real solo viaja por correo. */
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  intentos: number;
  createdAt?: Date;
  updatedAt?: Date;
}

type UserTokenCreationAttributes = Optional<
  UserTokenAttributes,
  'id' | 'usedAt' | 'intentos' | 'createdAt' | 'updatedAt'
>;

export class UserToken
  extends Model<UserTokenAttributes, UserTokenCreationAttributes>
  implements UserTokenAttributes {
  public id!: number;
  public userId!: number;
  public tipo!: UserTokenType;
  public tokenHash!: string;
  public expiresAt!: Date;
  public usedAt!: Date | null;
  public intentos!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export function initUserTokenModel(sequelize: Sequelize): typeof UserToken {
  UserToken.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false },
      tipo: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [[...USER_TOKEN_TYPES]] }
      },
      tokenHash: { type: DataTypes.STRING(128), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      usedAt: { type: DataTypes.DATE, allowNull: true },
      intentos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
    },
    { sequelize, tableName: 'user_tokens', timestamps: true }
  );

  return UserToken;
}
