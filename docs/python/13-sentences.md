# 13. Фразы целиком

Код: `SentenceExercise` в `backend/app/content.py`, `check_sentence` в `backend/app/domain/answers.py`.

## Два вида заданий в одном списке

```python
AnyExercise = Annotated[ChoiceExercise | SentenceExercise, Field(discriminator="kind")]
```

Это **discriminated union**, как в TypeScript: `{ kind: "ending", ... } | { kind: "order", ... }`.
Pydantic смотрит на `kind` и сразу знает, какой класс проверять. Без `discriminator` он пробовал бы
оба по очереди, и ошибка была бы длинной и непонятной.

В коде тип сужается через `isinstance`, как через `if (x.kind === ...)`:

```python
if isinstance(exercise, SentenceExercise):
    verdict = exercise.check(answer)
else:
    verdict = check_answer(answer, exercise.accepted, exercise.options)
```

В базе ничего не поменялось: задание лежит в JSONB-колонке `payload`, миграция не нужна.

## Перемешать, но всегда одинаково

`random.shuffle` давал бы новый порядок при каждом запросе. Поэтому слова сортируются по хешу от id
задания и номера слова: порядок выглядит случайным, но не меняется. Если он случайно совпал с
правильной фразой, берётся следующий.

Попыток не больше ста. Фразу из одного слова перемешать нельзя, и `while True` завис бы навсегда:
так и случилось, пока я писал тест.

## Проверь себя

1. Почему `kawa` вместо `kawą` в собранной фразе считается ошибкой, а при вводе с клавиатуры
   подсказкой про хвостик?
2. Зачем заданию список верных ответов, а не один?
