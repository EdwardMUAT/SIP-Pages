CSC263 RPG - IMPROVED BUILD
===========================

This build starts from the fixed version (duplicate Wolf/Goblin classes
removed, extensions normalized) and adds the improvements below. Every
change is marked with an IMPROVEMENT comment in the source.

THE BIG ONE: GUI NOW USES THE REAL OOP HIERARCHY
Previously GameGUI contained its own simplified nested Player and Enemy
classes, so the Warrior/Mage buttons never created real Warrior or Mage
objects, and the Wolf and Goblin classes never appeared in the GUI game.
The nested classes are removed. The GUI now:
  - Creates real Warrior or Mage objects (with a name prompt) on class
    selection
  - Spawns real Wolf or Goblin objects through the abstract Enemy
    reference on encounters
  - Resolves combat polymorphically in both directions

SUPPORTING CHANGES
1. Player: added restoreHealth(int) capped at 100, and an abstract
   attackDamage() so each class computes damage its own way.
2. Warrior: attackDamage() scales with strength (10 + strength + 0-5).
3. Mage: attackDamage() spends 10 mana for a 35-damage spell, falling
   back to a weak 10-damage staff hit when out of mana. Mana is now a
   real gameplay resource.
4. Enemy: added getName(), getHealth(), takeDamage(), isDefeated();
   attack(Player) now returns the damage dealt so the GUI can report it.
5. SaveLoad BUG FIX: the original only wrote the class line for Mage,
   so a saved Warrior produced a file that could never load. Both
   classes now save and load with their class stat.
6. GameGUI: Load Game actually works; combat reports both sides' health;
   defeating an enemy clears it and returns exploration controls;
   the player can now LOSE (defeat dialog, back to main menu); exiting
   mid-game offers to save first.

HOW TO COMPILE AND RUN
    javac *.java
    java GameGUI        (the Swing game)
    java DemoRun        (console OOP demo)

VERIFIED
Compiles clean on JDK 21. Warrior save/load round-trip, the heal cap,
polymorphic damage for both classes, and enemy defeat detection were
all tested and confirmed working.
