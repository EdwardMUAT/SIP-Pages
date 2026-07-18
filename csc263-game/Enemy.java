abstract class Enemy {
    protected String name;
    protected int health;

    public Enemy(String name, int health) {
        this.name = name;
        this.health = health;
    }

    // IMPROVEMENT: public accessors so the GUI can read enemy state
    // without breaking encapsulation of the protected fields
    public String getName() { return name; }

    public int getHealth() { return health; }

    public void takeDamage(int damage) {
        this.health -= damage;
        if (this.health < 0) this.health = 0;
    }

    public boolean isDefeated() { return this.health <= 0; }

    // IMPROVEMENT: attack now returns the damage dealt so callers
    // (like the GUI) can report it, while subclasses keep their own
    // polymorphic attack behavior
    public abstract int attack(Player player);
}
