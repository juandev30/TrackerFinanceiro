from decimal import ROUND_HALF_UP, Decimal


def brl(value: Decimal | float | int) -> str:
    """Formata um valor no padrão brasileiro: R$ 1.234,56."""
    amount = Decimal(str(value)).quantize(Decimal("0.01"), ROUND_HALF_UP)
    sign = "-" if amount < 0 else ""
    integer, _, cents = f"{abs(amount):.2f}".partition(".")
    groups = []
    while integer:
        groups.insert(0, integer[-3:])
        integer = integer[:-3]
    return f"{sign}R$ {'.'.join(groups)},{cents}"


def pct(value: float) -> str:
    return f"{value:.1f}%".replace(".", ",")
