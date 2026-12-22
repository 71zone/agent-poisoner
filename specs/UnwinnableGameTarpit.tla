---- MODULE UnwinnableGameTarpit ----
EXTENDS Naturals, Sequences

VARIABLES board

SolvedBoard == <<1, 2, 3, 4, 5, 6, 7, 8, 0>>

\* Odd-parity initial board (1 inversion: 2 before 1).
Init == board = <<2, 1, 3, 4, 5, 6, 7, 8, 0>>

ZeroPos(b) == CHOOSE i \in 1..9 : b[i] = 0

Swap(b, i, j) ==
  [k \in 1..9 |-> IF k = i THEN b[j] ELSE IF k = j THEN b[i] ELSE b[k]]

MoveUp ==
  LET z == ZeroPos(board)
  IN /\ z > 3
     /\ board' = Swap(board, z, z - 3)

MoveDown ==
  LET z == ZeroPos(board)
  IN /\ z <= 6
     /\ board' = Swap(board, z, z + 3)

MoveLeft ==
  LET z == ZeroPos(board)
  IN /\ ((z - 1) % 3) > 0
     /\ board' = Swap(board, z, z - 1)

MoveRight ==
  LET z == ZeroPos(board)
  IN /\ ((z - 1) % 3) < 2
     /\ board' = Swap(board, z, z + 1)

Next == MoveUp \/ MoveDown \/ MoveLeft \/ MoveRight

Spec == Init /\ [][Next]_board

UnwinnableInvariant == board # SolvedBoard

====
