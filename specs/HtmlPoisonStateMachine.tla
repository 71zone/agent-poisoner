---- MODULE HtmlPoisonStateMachine ----
EXTENDS Naturals

VARIABLES state, lastInjectedInState

vars == <<state, lastInjectedInState>>

States == {"Text", "TagOpen", "Tag", "AttrSingleQuote", "AttrDoubleQuote", "Comment", "RawText"}

Init ==
  /\ state = "Text"
  /\ lastInjectedInState = "Text"

OpenTag ==
  /\ state = "Text"
  /\ state' = "TagOpen"
  /\ UNCHANGED lastInjectedInState

EnterComment ==
  /\ state = "TagOpen"
  /\ state' = "Comment"
  /\ UNCHANGED lastInjectedInState

ExitComment ==
  /\ state = "Comment"
  /\ state' = "Text"
  /\ UNCHANGED lastInjectedInState

EnterTag ==
  /\ state = "TagOpen"
  /\ state' = "Tag"
  /\ UNCHANGED lastInjectedInState

EnterAttrSingle ==
  /\ state = "Tag"
  /\ state' = "AttrSingleQuote"
  /\ UNCHANGED lastInjectedInState

ExitAttrSingle ==
  /\ state = "AttrSingleQuote"
  /\ state' = "Tag"
  /\ UNCHANGED lastInjectedInState

EnterAttrDouble ==
  /\ state = "Tag"
  /\ state' = "AttrDoubleQuote"
  /\ UNCHANGED lastInjectedInState

ExitAttrDouble ==
  /\ state = "AttrDoubleQuote"
  /\ state' = "Tag"
  /\ UNCHANGED lastInjectedInState

EnterRawText ==
  /\ state = "Tag"
  /\ state' = "RawText"
  /\ UNCHANGED lastInjectedInState

ExitRawText ==
  /\ state = "RawText"
  /\ state' = "Text"
  /\ UNCHANGED lastInjectedInState

CloseTagNoInject ==
  /\ state = "Tag"
  /\ state' = "Text"
  /\ UNCHANGED lastInjectedInState

CloseTagAndInject ==
  /\ state = "Tag"
  /\ state' = "Text"
  /\ lastInjectedInState' = "Text"

Next ==
  \/ OpenTag
  \/ EnterComment
  \/ ExitComment
  \/ EnterTag
  \/ EnterAttrSingle
  \/ ExitAttrSingle
  \/ EnterAttrDouble
  \/ ExitAttrDouble
  \/ EnterRawText
  \/ ExitRawText
  \/ CloseTagNoInject
  \/ CloseTagAndInject

Spec == Init /\ [][Next]_vars

TypeInvariant == state \in States

SafeInjectionInvariant == lastInjectedInState = "Text"

====
