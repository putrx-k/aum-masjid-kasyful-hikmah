# Generated to allow blank telepon and email when official contact is not yet published

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("aum", "0001_initial"),
    ]

    operations = [
        migrations.AlterField(
            model_name="profil",
            name="email",
            field=models.EmailField(blank=True, max_length=254),
        ),
        migrations.AlterField(
            model_name="profil",
            name="telepon",
            field=models.CharField(blank=True, max_length=50),
        ),
    ]
