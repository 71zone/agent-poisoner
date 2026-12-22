---- MODULE StaticMazeTarpit ----
EXTENDS Naturals

CONSTANTS NodeCount

VARIABLES location, inMaze

vars == <<location, inMaze>>

Init ==
  /\ location = "RealSite"
  /\ inMaze = FALSE

StayOnRealSite ==
  /\ ~inMaze
  /\ UNCHANGED vars

EnterHoneypot ==
  /\ ~inMaze
  /\ location' = 0
  /\ inMaze' = TRUE

StepMaze ==
  /\ inMaze
  /\ location \in 0..(NodeCount - 1)
  /\ \E delta \in {1, 2} :
       location' = (location + delta) % NodeCount
  /\ inMaze' = TRUE

Next == StayOnRealSite \/ EnterHoneypot \/ StepMaze

Spec == Init /\ [][Next]_vars

ClosedTrapInvariant ==
  inMaze => location \in 0..(NodeCount - 1)

====
