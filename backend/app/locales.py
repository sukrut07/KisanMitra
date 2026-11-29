from typing import Literal, get_args

Locale = Literal["en", "mr", "hi", "gu", "pa", "kn", "ta", "te", "bn"]
LOCALES = get_args(Locale)
