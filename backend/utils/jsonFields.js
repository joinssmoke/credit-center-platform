/**
 * Утилиты для сериализации/десериализации JSON-полей в SQLite.
 * Prisma хранит file, replyTo, offer, documents как String?,
 * а фронтенд ожидает их как объекты.
 */

/** Сериализовать значение в JSON-строку для записи в БД */
function serializeJson(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value; // уже строка
  return JSON.stringify(value);
}

/** Десериализовать JSON-строку обратно в объект */
function parseJson(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value; // уже объект
  try {
    return JSON.parse(value);
  } catch {
    return value; // вернуть как есть, если не JSON
  }
}

/** Десериализовать JSON-поля в объекте сообщения */
function parseMessageFields(msg) {
  if (!msg) return msg;
  return {
    ...msg,
    file: parseJson(msg.file),
    replyTo: parseJson(msg.replyTo),
  };
}

/** Десериализовать массив сообщений */
function parseMessagesArray(messages) {
  return messages.map(parseMessageFields);
}

module.exports = { serializeJson, parseJson, parseMessageFields, parseMessagesArray };
