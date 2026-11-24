import email from "infra/email.js";
import database from "infra/database.js";
import webserver from "infra/webserver.js";
import user from "models/user.js";

const EXPIRATION_IN_MILLISECONDS = 60 * 15 * 1000; // 15 min

async function create(userId) {
  const expiresAt = new Date(Date.now() + EXPIRATION_IN_MILLISECONDS);
  const newToken = await runInsertQuery(userId, expiresAt);
  return newToken;

  async function runInsertQuery(userId, expiresAt) {
    const results = await database.query({
      text: `INSERT INTO user_activation_tokens (user_id, expires_at) VALUES ($1, $2) RETURNING *;`,
      values: [userId, expiresAt],
    });
    return results.rows[0];
  }
}

async function activateUserByUserId(userId) {
  const activatedUser = await user.setFeatures(userId, [
    "create:session",
    "read:session",
  ]);
  return activatedUser;
}

async function sendEmailToUser(user, activationToken) {
  await email.send({
    from: "Luli <contato@pontosdaluli.com.br>",
    to: user.email,
    subject: "Ative sua conta no Pontos da Luli",
    text: `Olá ${user.username},\n\nPara ativar sua conta, clique no link abaixo:\n
${webserver.origin}/cadastro/ativar/${activationToken.id}\n\nObrigado!`,
  });
}

async function findOneValidById(tokenId) {
  const activationTokenObject = await runSelectQuery(tokenId);
  return activationTokenObject;

  async function runSelectQuery(tokenId) {
    const results = await database.query({
      text: `SELECT * FROM user_activation_tokens WHERE id = $1 AND expires_at > NOW() AND used_at IS NULL LIMIT 1;`,
      values: [tokenId],
    });
    if (results.rowCount === 0) {
      throw new UnauthorizedError({
        message: "The provided Token is invalid or has expired",
        action: "Please generate a new token and try again",
      });
    }
    return results.rows[0];
  }
}

async function markTokenAsUsed(activationTokenId) {
  const usedActivationToken = await runUpdateQuery(activationTokenId);
  return usedActivationToken;

  async function runUpdateQuery(activationTokenId) {
    const results = await database.query({
      text: `UPDATE user_activation_tokens SET used_at=timezone('utc', now()), updated_at=timezone('utc', now()) WHERE id = $1 RETURNING *;`,
      values: [activationTokenId],
    });
    return results.rows[0];
  }
}

const activation = {
  sendEmailToUser,
  create,
  findOneValidById,
  markTokenAsUsed,
  activateUserByUserId,
};

export default activation;
