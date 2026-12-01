# Примеры для демонстрации

## 1. Проверка сервера
`GET http://localhost:3000/api/health`

Ожидается `200 OK`.

## 2. Регистрация пользователя
`POST http://localhost:3000/api/auth/register`

```json
{
  "name": "Тестовый пользователь",
  "email": "user@example.com",
  "password": "TestPass123"
}
```

## 3. Вход администратора
`POST http://localhost:3000/api/auth/login`

```json
{
  "email": "admin@cinemap.local",
  "password": "Admin12345!"
}
```

Скопируйте `accessToken` из ответа и используйте его как Bearer Token в защищённых запросах.

## 4. Получение фильмов
`GET http://localhost:3000/api/movies`

## 5. Просмотр сеансов
`GET http://localhost:3000/api/sessions`

## 6. Бронирование
`POST http://localhost:3000/api/bookings`

Заголовок: `Authorization: Bearer <token>`

```json
{
  "sessionId": 1,
  "row": 1,
  "seat": 1
}
```
