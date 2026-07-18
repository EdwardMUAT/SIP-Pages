// Headless demo to prove the OOP hierarchy runs (polymorphism, inheritance, abstraction)
public class DemoRun {
    public static void main(String[] args) {
        System.out.println("=== FedByFire / MysticForest RPG - OOP demo ===\n");

        // Polymorphism: Player reference holds Warrior then Mage
        Player hero = new Warrior("Aldric", 18);
        System.out.println("Created hero: " + hero.getName() + " (Warrior)");
        hero.move(3);
        hero.specialAbility();
        System.out.println();

        Player mage = new Mage("Elara", 50);
        System.out.println("Created hero: " + mage.getName() + " (Mage)");
        mage.specialAbility();
        System.out.println();

        // Abstraction + polymorphism: Enemy base, concrete subclasses
        Enemy wolf = new Wolf();
        Enemy goblin = new Goblin();
        System.out.println("Hero health before combat: " + hero.getHealth());
        int d1 = wolf.attack(hero);
        System.out.println("(Wolf dealt " + d1 + " damage)");
        System.out.println("Hero health after wolf: " + hero.getHealth());
        int d2 = goblin.attack(hero);
        System.out.println("(Goblin dealt " + d2 + " damage)");
        System.out.println("Hero health after goblin: " + hero.getHealth());
        System.out.println();

        // Mage overrides takeDamage
        System.out.println("Mage takes a hit:");
        wolf.attack(mage);
    }
}
