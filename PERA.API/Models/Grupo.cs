namespace PERA.API.Models;

public class DocenteTutor
{
    public int Id { get; set; }
    public string Nombre { get; set; } = "";
    public string Correo { get; set; } = "";
}

public class Grupo
{
    public int Id { get; set; }
    public int Numero { get; set; }
    public string Ciclo { get; set; } = "";
    public int IdDocente { get; set; }
    // Ids de estudiantes (= id de incorporación)
    public List<int> Estudiantes { get; set; } = new();
}
