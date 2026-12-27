import click

from .accounts import password_problem
from .database import prepare_database
from .extensions import db
from .models import Addition, Gift, Reply, User
from .photos import MODEL, clean_up


def register(app):
    @app.cli.command("init-db", help="Create the database tables.")
    def init_db():
        prepare_database()
        click.echo("Database is ready.")

    @app.cli.command("cleanup", help="Delete expired gifts and unused photos.")
    def cleanup():
        gifts, photos = clean_up(app)
        click.echo(f"Deleted {gifts} expired gifts and {photos} unused photos.")

    @app.cli.command("download-model", help="Download the background removal model.")
    def download_model():
        from rembg import new_session
        new_session(MODEL)
        click.echo("Model is ready.")

    @app.cli.command("stats", help="Show how people use the site.")
    def stats():
        gifts = Gift.query.count()
        opened = Gift.query.filter(Gift.views > 0).count()
        click.echo(f"Accounts: {User.query.count()}")
        click.echo(f"Gifts: {gifts}, opened at least once: {opened}")
        click.echo(f"Gifts started from another gift: {Gift.query.filter(Gift.source_id.isnot(None)).count()}")
        click.echo(f"Group gifts: {db.session.query(Addition.gift_id).distinct().count()}, "
                   f"additions: {Addition.query.count()}")
        click.echo(f"Replies: {Reply.query.count()}")

    @app.cli.command("reset-password", help="Set a new password for an account.")
    @click.argument("email")
    @click.password_option()
    def reset_password(email, password):
        user = User.query.filter_by(email=email.strip().lower()).first()
        if not user:
            raise click.ClickException("No account has that email.")
        problem = password_problem(password)
        if problem:
            raise click.ClickException(problem)
        user.set_password(password)
        db.session.commit()
        click.echo("Password changed.")
